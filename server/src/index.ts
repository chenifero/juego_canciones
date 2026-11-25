import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { Server, type Socket } from 'socket.io'
import type { Ack, TrackInfo } from '../../shared/types.ts'
import { config } from './config.ts'
import { Engine, GameError, type EngineSnapshot } from './engine.ts'
import { MockProvider } from './music/mock.ts'
import type { MusicProvider } from './music/provider.ts'
import { SpotifyProvider } from './music/spotify.ts'
import { PHOTO_DIR, deleteAllPhotos, deletePhoto, savePhoto } from './photos.ts'
import { famousAlbums } from './albums.ts'
import { LoginGuard, WindowCounter, clientIp } from './ratelimit.ts'
import { MIN_ARTISTS, SEED_QUERIES, distinctArtists, poolEntries } from './quiz.ts'
import { debounced, readJson, writeJson } from './store.ts'
import { securityHeaders } from './security.ts'

// ───────────────────────── motor + reproductor ─────────────────────────

const music: MusicProvider = config.mock ? new MockProvider() : new SpotifyProvider()
const spotify = music instanceof SpotifyProvider ? music : null
const engine = new Engine()
const STATE_FILE = 'state.json'

const saved = readJson<EngineSnapshot>(STATE_FILE)
if (saved) engine.restore(saved)
engine.bindAdminPin(config.adminPin) // si cambió el PIN, las sesiones antiguas de la dueña se cierran
if (config.mock && !engine.open) engine.openNight() // en el simulador la noche arranca abierta

const persist = debounced(() => writeJson(STATE_FILE, engine.snapshot()), 1_000)

/** Errores recientes de Spotify para enseñárselos a la dueña. */
let lastMusicError: { message: string; at: number } | null = null

// ───────────────────────── límites de uso ─────────────────────────

/** Intentos de PIN: espera creciente por IP y tope global por minuto. */
const loginGuard = new LoginGuard()
/** Altas de jugadores nuevos por IP (el bar entero comparte la wifi, de ahí el margen). */
const joinLimit = new WindowCounter(60, 10 * 60_000)
/** Freno de códigos de la noche equivocados, por IP. Generoso: el wifi del bar comparte IP y un acierto lo reinicia. */
const codeGuard = new LoginGuard(8, 1_000_000)
/** Búsquedas y consultas a Spotify: por IP y en total, para no gastar el cupo de la cuenta de la dueña. */
const searchPerIp = new WindowCounter(30, 10_000)
const searchGlobal = new WindowCounter(80, 10_000)
const photoPerIp = new WindowCounter(12, 60_000)
/** Conexiones abiertas a la vez por IP. */
const MAX_SOCKETS_PER_IP = 150
const socketsPerIp = new Map<string, number>()

// ───────────────────────── HTTP ─────────────────────────

const app = express()
app.disable('x-powered-by')
app.use(securityHeaders({ production: process.env.NODE_ENV === 'production' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mock: config.mock, spotify: music.isConnected(), open: engine.open })
})

/** La dueña pulsa "Conectar Spotify" en su panel → aquí → Spotify. */
app.get('/auth/login', (req, res) => {
  if (!spotify) return res.status(400).send('Estás en modo simulador (MOCK_SPOTIFY=1)')
  // El enlace lo crea el panel con un código de un solo uso (60 s): el token de la dueña nunca viaja en la URL
  if (!engine.consumeLinkCode(req.query.code)) return res.status(403).send('Enlace caducado: vuelve a pulsarlo desde el panel de la dueña')
  if (!config.spotify.clientId) return res.status(500).send('Falta SPOTIFY_CLIENT_ID en .env')
  res.redirect(spotify.authorizeUrl())
})

/** Vuelta desde Spotify (debe coincidir con la Redirect URI de la app). */
app.get('/callback', async (req, res) => {
  const back = `${config.webOrigin}/admin`
  if (!spotify) return res.redirect(back)
  const { code, state, error } = req.query as Record<string, string | undefined>
  if (error || !code || !state) return res.redirect(`${back}?spotify=${encodeURIComponent(error ?? 'error')}`)
  try {
    await spotify.handleCallback(code, state)
    lastMusicError = null
    void tick()
    res.redirect(`${back}?spotify=ok`)
  } catch (err) {
    console.error('Callback de Spotify:', err)
    res.redirect(`${back}?spotify=${encodeURIComponent((err as Error).message)}`)
  }
})

// Selfies de la noche (la URL lleva versión, así que se pueden cachear)
app.use('/api/fotos', express.static(PHOTO_DIR, { maxAge: '1d' }), (_req, res) => void res.status(404).end())

// En producción el servidor sirve también la web compilada
if (existsSync(config.webDist)) {
  app.use(express.static(config.webDist, { index: false, maxAge: '1h' }))
  app.get(/^\/(?!api|auth|callback|socket\.io).*/, (_req, res) => {
    res.sendFile(join(config.webDist, 'index.html'))
  })
}

const http = createServer(app)
const io = new Server(http, {
  cors: config.webOrigin ? { origin: config.webOrigin } : undefined,
  pingInterval: 20_000,
  pingTimeout: 25_000,
})

// ───────────────────────── difusión de estado ─────────────────────────

function onlineUserIds(): Set<string> {
  const ids = new Set<string>()
  for (const s of io.sockets.sockets.values()) if (s.data.userId) ids.add(s.data.userId as string)
  return ids
}

let broadcastTimer: NodeJS.Timeout | null = null
function broadcast(): void {
  if (broadcastTimer) return
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null
    const online = onlineUserIds()
    io.emit('state', engine.publicState(online.size))
    for (const uid of online) {
      const u = engine.userById(uid)
      if (u) io.to(`user:${uid}`).emit('me', engine.meState(u))
    }
    if (io.sockets.adapter.rooms.get('admin')?.size) {
      io.to('admin').emit('admin:state', {
        ...engine.adminState(online, music.accountName()),
        musicError: lastMusicError,
        mock: config.mock,
        spotifyConfigured: config.mock || !!config.spotify.clientId,
      })
    }
  }, 60)
}

engine.onChange = () => {
  persist()
  broadcast()
}
engine.onDuelResult = (r) => io.emit('duel:result', r)

// ───────────────────────── bucle del reproductor ─────────────────────────

/** Para no llenar el log: un mismo fallo de Spotify se escribe una vez cada 10 min (los números, como los minutos que faltan, no cuentan). */
let lastLogged: { key: string; at: number } | null = null
function logMusicError(message: string): void {
  const key = message.replace(/\d+/g, '#')
  if (lastLogged?.key === key && Date.now() - lastLogged.at < 10 * 60_000) return
  lastLogged = { key, at: Date.now() }
  console.error(`⚠️  Spotify: ${message}`)
}

let ticking = false
async function tick(): Promise<void> {
  if (ticking) return
  ticking = true
  try {
    let result
    try {
      result = await music.getPlayback()
    } catch (err) {
      lastMusicError = { message: (err as Error).message, at: Date.now() }
      logMusicError(lastMusicError.message)
      result = { status: 'error' as const, playback: null }
    }
    if (result.status !== 'error' && lastLogged) {
      console.log('✅ Spotify vuelve a responder')
      lastLogged = null
    }
    const toQueue = engine.onPlayback(result.status, result.playback)
    if (toQueue) {
      try {
        await music.addToQueue(toQueue.track.uri)
        engine.confirmLock(toQueue.id)
        console.log(`🎶 A la cola: ${toQueue.track.title} — ${toQueue.track.artist}`)
      } catch (err) {
        lastMusicError = { message: `No se pudo añadir a la cola: ${(err as Error).message}`, at: Date.now() }
        console.error(lastMusicError.message)
        engine.unlock(toQueue.id)
      }
    }
    broadcast()
  } finally {
    ticking = false
  }
}

/**
 * Cada cuánto se pregunta a Spotify. Su cupo es limitado y el bucle corre las 24 h, así que
 * solo se aprieta cuando hace falta: cerca del cierre o del duelo, con música sonando.
 */
function nextDelay(): number {
  const lockAt = engine.lockAt()
  const duelAt = engine.duelAt()
  const soon =
    (lockAt !== null && lockAt - Date.now() < 12_000) ||
    (duelAt !== null && Math.abs(duelAt - Date.now() - 5_000) < 7_000)
  if (config.mock) return soon ? 1_000 : 2_500
  // Con Spotify bloqueado no se llama (tick falla en local, sin tráfico) y se mira de vez en cuando para refrescar el aviso
  const blocked = spotify?.blockedForMs('player') ?? 0
  if (blocked > 0) return Math.min(blocked + 500, 30_000)
  if (soon) return 1_000
  if (!engine.open) return 30_000 // noche cerrada: solo para el piloto del mando
  if (lockAt !== null) return 4_000 // sonando: el progreso se calcula en el móvil, no hace falta más
  return onlineUserIds().size ? 5_000 : 15_000 // abierta pero sin música: vale esperar más si no hay nadie
}

function loop(): void {
  void tick().finally(() => setTimeout(loop, nextDelay()))
}

// ───────────────────────── sockets ─────────────────────────

type Handler<T> = (payload: Record<string, unknown>) => T | Promise<T>

/** Envuelve un handler para devolver siempre { ok, data | error } por el ack. */
function on<T>(socket: Socket, event: string, handler: Handler<T>): void {
  socket.on(event, async (payload: unknown, ack?: (r: Ack<T>) => void) => {
    const reply = typeof ack === 'function' ? ack : () => {}
    try {
      const data = await handler((payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>)
      reply({ ok: true, data })
    } catch (err) {
      if (err instanceof GameError) reply({ ok: false, error: err.message, code: err.code })
      else {
        console.error(`Error en ${event}:`, err)
        reply({ ok: false, error: (err as Error).message || 'Algo ha fallado' })
      }
    }
  })
}

/** Caché de resultados de búsqueda: al pedir, el cliente solo manda el id. */
const trackCache = new Map<string, { track: TrackInfo; at: number }>()
function cacheTracks(tracks: TrackInfo[]): void {
  const now = Date.now()
  for (const t of tracks) trackCache.set(t.id, { track: t, at: now })
  if (trackCache.size > 2_000) for (const [k, v] of trackCache) if (now - v.at > 30 * 60_000) trackCache.delete(k)
}

/**
 * Bote de canciones para la trivia: lo que se ha buscado esta noche
 * y, si aún hay poco, unas búsquedas de reserva (se hacen una vez y se guardan 1 h).
 */
let seedTracks: TrackInfo[] = []
let seedAt = 0
let seeding: Promise<void> | null = null
function quizPool(): TrackInfo[] {
  return [...[...trackCache.values()].map((v) => v.track), ...seedTracks, ...(music.sampleTracks?.() ?? [])]
}
async function ensureQuizPool(): Promise<TrackInfo[]> {
  const enough = distinctArtists(poolEntries([...engine.tracksTonight(), ...quizPool()])) >= MIN_ARTISTS * 2
  if (!enough && Date.now() - seedAt > 60 * 60_000) {
    seeding ??= (async () => {
      const found = await Promise.allSettled(SEED_QUERIES.map((q) => music.search(q)))
      const tracks = found.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      if (tracks.length) {
        seedTracks = tracks
        seedAt = Date.now()
      }
    })().finally(() => (seeding = null))
    await seeding
  }
  return quizPool()
}

io.on('connection', (socket) => {
  const ip = clientIp(socket)
  const open = (socketsPerIp.get(ip) ?? 0) + 1
  if (open > MAX_SOCKETS_PER_IP) {
    socket.disconnect(true)
    return
  }
  socketsPerIp.set(ip, open)
  socket.on('disconnect', () => {
    const left = (socketsPerIp.get(ip) ?? 1) - 1
    if (left <= 0) socketsPerIp.delete(ip)
    else socketsPerIp.set(ip, left)
  })

  const auth = socket.handshake.auth as { token?: string; deviceId?: string; adminToken?: string }
  const deviceId = typeof auth.deviceId === 'string' ? auth.deviceId.slice(0, 64) : ''

  const bindUser = (token: unknown) => {
    const u = engine.auth(token)
    if (u) {
      socket.data.userId = u.id
      void socket.join(`user:${u.id}`)
    }
    return u
  }
  bindUser(auth.token)
  if (engine.isAdmin(auth.adminToken)) void socket.join('admin')

  const me = () => {
    const u = socket.data.userId ? engine.userById(socket.data.userId as string) : undefined
    if (!u) throw new GameError('Tu sesión ha caducado: vuelve a entrar', 'NO_SESSION')
    return u
  }
  const admin = (p: Record<string, unknown>) => {
    if (!engine.isAdmin(p.adminToken)) throw new GameError('Sesión de administración caducada', 'NO_ADMIN')
  }

  socket.emit('state', engine.publicState(onlineUserIds().size))
  if (socket.data.userId) socket.emit('me', engine.meState(me()))
  else if (auth.token) socket.emit('session:expired')
  broadcast()

  // ── clientes ──
  on(socket, 'join', (p) => {
    if (!joinLimit.take(ip)) throw new GameError('Demasiada gente entrando a la vez. Prueba en unos minutos', 'RATE')
    const wait = codeGuard.wait(ip)
    if (wait > 0) throw new GameError(`Demasiados códigos fallidos. Espera ${wait} s`, 'RATE_LIMIT')
    let res: ReturnType<typeof engine.join>
    try {
      res = engine.join(p.alias, deviceId, p.code)
    } catch (err) {
      if (err instanceof GameError && err.code === 'BAD_CODE') codeGuard.fail(ip)
      throw err
    }
    codeGuard.ok(ip)
    bindUser(res.token)
    broadcast()
    return res
  })

  let lastSearch = 0
  on(socket, 'search', async (p) => {
    me()
    const q = String(p.q ?? '').trim().slice(0, 80)
    if (q.length < 2) return []
    const now = Date.now()
    if (now - lastSearch < 400 || !searchPerIp.take(ip) || !searchGlobal.take('all')) throw new GameError('Más despacio 🙂', 'RATE')
    lastSearch = now
    const tracks = await music.search(q)
    cacheTracks(tracks)
    return tracks
  })

  on(socket, 'request', async (p) => {
    const u = me()
    const trackId = String(p.trackId ?? '')
    let track = trackCache.get(trackId)?.track
    if (!track) {
      if (!searchPerIp.take(ip) || !searchGlobal.take('all')) throw new GameError('Más despacio 🙂', 'RATE')
      track = (await music.getTrack(trackId)) ?? undefined
    }
    if (!track) throw new GameError('No encuentro esa canción')
    return engine.requestSong(u, track)
  })

  on(socket, 'support', (p) => engine.support(me(), p.requestId))
  on(socket, 'game:start', async (p) => {
    const u = me()
    // En el VS el juego lo decide el servidor (sorpresa, igual para los dos equipos): se preparan los datos de los dos de preguntas
    const duel = engine.inDuel(u)
    const pool = duel || p.game === 'trivia' ? await ensureQuizPool() : []
    const albums = duel || p.game === 'cover' ? await famousAlbums(music, MIN_ARTISTS) : []
    return engine.startGame(u, p.game, pool, albums)
  })
  on(socket, 'game:answer', (p) => engine.answerQuiz(me(), p.sessionId, p.choice, p.ms))
  on(socket, 'game:finish', (p) => engine.finishGame(me(), p.sessionId, p.score))

  let lastPhoto = 0
  on(socket, 'photo:set', (p) => {
    const u = me()
    if (Date.now() - lastPhoto < 3_000 || !photoPerIp.take(ip)) throw new GameError('Espera un momento antes de cambiarla', 'RATE')
    savePhoto(u.id, p.data)
    lastPhoto = Date.now()
    engine.setPhoto(u)
    return engine.meState(u).user
  })
  on(socket, 'photo:clear', () => {
    const u = me()
    deletePhoto(u.id)
    engine.clearPhoto(u.id)
    return true
  })
  on(socket, 'dose:redeem', (p) => engine.redeemDose(me(), p.code, p.requestId))

  // ── panel de la dueña ──
  on(socket, 'admin:login', (p) => {
    const wait = loginGuard.wait(ip)
    if (wait > 0) throw new GameError(`Demasiados intentos. Espera ${wait} s`, 'RATE_LIMIT')
    let token: string
    try {
      token = engine.adminLogin(p.pin, config.adminPin)
    } catch (err) {
      loginGuard.fail(ip)
      throw err
    }
    loginGuard.ok(ip)
    void socket.join('admin')
    broadcast()
    return { token }
  })
  on(socket, 'admin:logout', (p) => {
    admin(p)
    engine.adminLogout(p.adminToken)
    void socket.leave('admin')
    return true
  })
  /** Código de un solo uso para el botón «Conectar Spotify» (así el token no viaja en la URL). */
  on(socket, 'admin:spotifyLink', (p) => {
    admin(p)
    return { code: engine.createLinkCode() }
  })
  on(socket, 'admin:hello', (p) => {
    admin(p)
    void socket.join('admin')
    broadcast()
    void tick() // con la noche cerrada se mira poco: al abrir el mando, que el piloto esté al día
    return true
  })
  on(socket, 'admin:newCode', (p) => {
    admin(p)
    return { code: engine.newCode() }
  })
  on(socket, 'admin:night', (p) => {
    admin(p)
    if (p.open) {
      engine.openNight()
      void tick() // la noche cerrada se mira poco: al abrir, que el mando se ponga al día ya
    } else {
      engine.closeNight()
      deleteAllPhotos()
      // Los usuarios se han borrado: cada móvil conectado olvida el suyo y, al reabrir, pide alias nuevo.
      for (const s of io.sockets.sockets.values()) {
        const uid = s.data.userId as string | undefined
        if (!uid) continue
        s.data.userId = undefined
        void s.leave(`user:${uid}`)
        s.emit('session:expired')
      }
    }
    io.emit('night', { open: engine.open })
    void tick()
    return engine.open
  })
  on(socket, 'admin:remove', (p) => {
    admin(p)
    engine.removeRequest(p.requestId)
    return true
  })
  on(socket, 'admin:ban', (p) => {
    admin(p)
    const uid = String(p.userId ?? '')
    engine.ban(uid)
    deletePhoto(uid)
    for (const s of io.sockets.sockets.values()) {
      if (s.data.userId === uid) {
        s.data.userId = undefined
        void s.leave(`user:${uid}`)
        s.emit('session:expired', { banned: true })
      }
    }
    return true
  })
  on(socket, 'admin:photo', (p) => {
    admin(p)
    const uid = String(p.userId ?? '')
    engine.clearPhoto(uid)
    deletePhoto(uid)
    return true
  })
  on(socket, 'admin:clearBans', (p) => {
    admin(p)
    engine.clearBans()
    return true
  })
  on(socket, 'admin:settings', (p) => {
    admin(p)
    engine.updateSettings(p.settings)
    return engine.settings
  })
  on(socket, 'admin:skip', async (p) => {
    admin(p)
    await music.skip()
    setTimeout(() => void tick(), 800)
    return true
  })
  on(socket, 'admin:dose', (p) => {
    admin(p)
    return engine.createDose()
  })
  on(socket, 'admin:doseStatus', (p) => {
    admin(p)
    return engine.doseStatus(String(p.code ?? ''))
  })
  on(socket, 'admin:spotifyLogout', (p) => {
    admin(p)
    spotify?.disconnect()
    void tick()
    return true
  })

  socket.on('disconnect', () => broadcast())
})

http.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`
❌ El puerto ${config.port} ya está en uso: ¿tienes otra copia arrancada (npm run dev y dev:mock a la vez)?
`)
    process.exit(1)
  }
  throw err
})

http.listen(config.port, () => {
  console.log(`\n🧪 BarmaGames escuchando en http://127.0.0.1:${config.port}`)
  console.log(`   Reproductor: ${config.mock ? 'SIMULADOR' : 'Spotify'} · Noche ${engine.open ? 'ABIERTA' : 'cerrada'}\n`)
  loop()
})
