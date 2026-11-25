/**
 * Prueba del freno por cupo de Spotify, con un fetch falso (sin red ni cuenta real):
 *   node server/scripts/spotify-limits.ts
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'barma-limits-'))
process.env.DATA_DIR = dir
process.env.SPOTIFY_CLIENT_ID = 'x'
process.env.SPOTIFY_CLIENT_SECRET = 'y'
writeFileSync(
  join(dir, 'spotify.json'),
  JSON.stringify({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 3_600_000, account: null }),
)

const { SpotifyProvider, fmtWait } = await import('../src/music/spotify.ts')

let failures = 0
function check(cond: unknown, msg: string): void {
  console.log(`${cond ? '✓' : '✗'} ${msg}`)
  if (!cond) failures++
}

let calls = 0
let retryAfter = '4821'
globalThis.fetch = (async () => {
  calls++
  return new Response(JSON.stringify({ error: { status: 429, message: 'Too many requests', reason: 'QUOTA_EXCEEDED' } }), {
    status: 429,
    headers: { 'retry-after': retryAfter },
  })
}) as typeof fetch

try {
  check(fmtWait(45_000) === '45 s' && fmtWait(4_821_000) === '81 min' && fmtWait(3 * 3_600_000) === '3 h', 'fmtWait da segundos, minutos u horas')

  const sp = new SpotifyProvider()
  const first = await sp.getPlayback().catch((e: Error) => e)
  check(first instanceof Error && first.message.includes('81 min'), `Un 429 con Retry-After de 4821 s avisa de ~81 min (${(first as Error).message})`)
  check(calls === 1, 'Se hizo una sola llamada real')
  check(sp.blockedForMs('player') > 4_800_000, 'Se respeta el Retry-After real (antes se recortaba a 30 s)')
  check(sp.blockedForMs('catalog') > 4_800_000, 'Un cupo agotado frena también las búsquedas')

  for (let i = 0; i < 20; i++) await sp.getPlayback().catch(() => {})
  await sp.search('hola').catch(() => {})
  check(calls === 1, 'Mientras dura el bloqueo no se vuelve a llamar a Spotify')

  const burst = new SpotifyProvider()
  retryAfter = '5'
  await burst.getPlayback().catch(() => {})
  check(burst.blockedForMs('player') > 4_000 && burst.blockedForMs('catalog') === 0, 'Un freno corto de 5 s solo afecta a la reproducción')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(failures ? `\n${failures} fallo(s)` : '\nTodo OK')
process.exit(failures ? 1 : 0)
