import { randomInt } from 'node:crypto'
import type { AlbumInfo, QuizRound } from '../../shared/types.ts'
import { HITS, type Hit } from './hits.ts'

/** Pregunta lista para el cliente + la respuesta buena (que no sale del servidor). */
export interface BuiltRound {
  round: QuizRound
  correct: number
}

export const COVER_ROUNDS = 3
export const COVER_TIME_MS = 7_000
export const TRIVIA_ROUNDS = 5
export const TRIVIA_TIME_MS = 8_000

/** Lo que hace falta para montar la partida de carátulas: álbumes de artistas distintos. */
export const MIN_ARTISTS = 6

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

interface Entry {
  title: string
  artist: string
  cover: string
  key: string
  artistKey: string
}

function distinctArtists(entries: Entry[]): number {
  return new Set(entries.map((e) => e.artistKey)).size
}

/** Elige `n` canciones de artistas todos distintos (y distintos de `avoid`). */
function pickDistinct(entries: Entry[], n: number, avoid: Set<string>): Entry[] {
  const out: Entry[] = []
  const used = new Set(avoid)
  for (const e of shuffle(entries)) {
    if (used.has(e.artistKey)) continue
    used.add(e.artistKey)
    out.push(e)
    if (out.length === n) break
  }
  return out
}

/** Pone la buena en una posición al azar entre tres falsas. */
function withOptions(right: Entry, wrong: Entry[], label: (e: Entry) => { title: string; sub?: string }): { options: QuizRound['options']; correct: number } {
  const all = shuffle([right, ...wrong])
  return { options: all.map(label), correct: all.indexOf(right) }
}

/**
 * Carátula pixelada: 3 portadas de álbumes famosos, 4 opciones (álbum + artista).
 * `seen`: las que ya le salieron a este jugador. No se repiten hasta que las haya visto todas
 * (entonces se baraja de nuevo); se apuntan aquí las de esta partida.
 */
export function buildCoverQuiz(albums: AlbumInfo[], seen: Set<string> = new Set()): BuiltRound[] | null {
  const pool: Entry[] = albums
    .filter((a) => a.cover)
    .map((a) => ({ title: a.name, artist: a.artist, cover: a.cover, key: `${norm(a.name)}|${norm(a.artist)}`, artistKey: norm(a.artist) }))
  if (distinctArtists(pool) < MIN_ARTISTS) return null
  let answers = pickDistinct(pool.filter((e) => !seen.has(e.key)), COVER_ROUNDS, new Set())
  if (answers.length < COVER_ROUNDS) {
    seen.clear()
    answers = pickDistinct(pool, COVER_ROUNDS, new Set())
  }
  if (answers.length < COVER_ROUNDS) return null
  for (const a of answers) seen.add(a.key)
  return answers.map((right) => {
    const wrong = pickDistinct(pool, 3, new Set([right.artistKey]))
    const { options, correct } = withOptions(right, wrong, (e) => ({ title: e.title, sub: e.artist }))
    return { round: { prompt: '¿Qué álbum es?', cover: right.cover, options, timeMs: COVER_TIME_MS }, correct }
  })
}

// ───────────────────────── trivia ─────────────────────────

interface Song extends Hit {
  /** Artista principal y colaboradores, normalizados. */
  artists: Set<string>
  titleKey: string
}

const SONGS: Song[] = HITS.map((h) => ({
  ...h,
  artists: new Set([h.artist, ...(h.feat ?? [])].map(norm)),
  titleKey: norm(h.title),
}))

/** Una canción al azar por artista: así no salen dos del mismo en la misma partida. */
function pickSongs(n: number): Song[] {
  const used = new Set<string>()
  const out: Song[] = []
  for (const s of shuffle(SONGS)) {
    const a = norm(s.artist)
    if (used.has(a)) continue
    used.add(a)
    out.push(s)
    if (out.length === n) break
  }
  return out
}

/**
 * Tres respuestas falsas del mismo género que la buena, de artistas distintos entre sí, sin nadie que
 * cante en la buena ni una canción que se llame igual: que se pueda acertar sin trampa ni cartón.
 */
function wrongSongs(right: Song): Song[] {
  const out: Song[] = []
  const used = new Set(right.artists)
  for (const s of shuffle(SONGS.filter((x) => x.genre === right.genre))) {
    const a = norm(s.artist)
    if (used.has(a) || [...s.artists].some((x) => right.artists.has(x)) || s.titleKey === right.titleKey) continue
    used.add(a)
    out.push(s)
    if (out.length === 3) break
  }
  return out
}

function withChoices(right: Song, wrong: Song[], label: (s: Song) => string): { options: QuizRound['options']; correct: number } {
  const all = shuffle([right, ...wrong])
  return { options: all.map((s) => ({ title: label(s) })), correct: all.indexOf(right) }
}

/** Trivia: 5 preguntas de éxitos de los 90 a hoy, alternando «¿Quién canta…?» y «¿Cuál es de…?». */
export function buildTriviaQuiz(): BuiltRound[] {
  return pickSongs(TRIVIA_ROUNDS).map((right, i) => {
    const wrong = wrongSongs(right)
    if (i % 2 === 0) {
      const { options, correct } = withChoices(right, wrong, (s) => s.artist)
      return { round: { prompt: `¿Quién canta «${right.title}»?`, options, timeMs: TRIVIA_TIME_MS }, correct }
    }
    const { options, correct } = withChoices(right, wrong, (s) => s.title)
    return { round: { prompt: `¿Cuál es de ${right.artist}?`, options, timeMs: TRIVIA_TIME_MS }, correct }
  })
}
