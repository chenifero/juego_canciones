/**
 * Prueba de los juegos de preguntas. Trivia: preguntas de éxitos de los 90 a hoy (banco fijo en hits.ts),
 * con respuestas falsas del mismo género y sin trampas (ni colaboradores ni títulos repetidos).
 */
import { HITS } from '../src/hits.ts'
import { FAMOUS_ALBUMS } from '../src/albums.ts'
import { buildCoverQuiz, buildTriviaQuiz, COVER_ROUNDS, TRIVIA_ROUNDS } from '../src/quiz.ts'

let failures = 0
const check = (cond: unknown, msg: string) => {
  console.log(`${cond ? '✅' : '❌'} ${msg}`)
  if (!cond) failures++
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')

// Cada género necesita al menos 4 artistas para tener 3 respuestas falsas
const byGenre = new Map<string, Set<string>>()
for (const h of HITS) byGenre.set(h.genre, (byGenre.get(h.genre) ?? new Set()).add(norm(h.artist)))
for (const [g, artists] of byGenre) check(artists.size >= 4, `${g}: ${artists.size} artistas`)
const keys = HITS.map((h) => `${norm(h.title)}|${norm(h.artist)}`)
check(new Set(keys).size === keys.length, `Sin canciones repetidas en el banco (${HITS.length})`)

const bySong = new Map(HITS.map((h) => [norm(h.title), h]))
const byArtist = new Map<string, typeof HITS>()
for (const h of HITS) byArtist.set(norm(h.artist), [...(byArtist.get(norm(h.artist)) ?? []), h])

let bad = 0
for (let n = 0; n < 2_000; n++) {
  const quiz = buildTriviaQuiz()
  if (quiz.length !== TRIVIA_ROUNDS) bad++
  for (const { round, correct } of quiz) {
    const opts = round.options.map((o) => o.title)
    if (opts.length !== 4 || new Set(opts.map(norm)).size !== 4 || correct < 0 || correct > 3) bad++
    const quien = round.prompt.match(/^¿Quién canta «(.+)»\?$/)
    if (quien) {
      const song = bySong.get(norm(quien[1]!))!
      const singers = new Set([song.artist, ...(song.feat ?? [])].map(norm))
      // Solo una opción canta esa canción, y es la buena
      opts.forEach((o, i) => {
        if (singers.has(norm(o)) !== (i === correct)) bad++
        if (byArtist.get(norm(o))?.[0]?.genre !== song.genre) bad++
      })
      continue
    }
    const cual = round.prompt.match(/^¿Cuál es de (.+)\?$/)
    if (!cual) {
      bad++
      continue
    }
    const artist = norm(cual[1]!)
    opts.forEach((o, i) => {
      const s = bySong.get(norm(o))!
      const sings = [s.artist, ...(s.feat ?? [])].map(norm).includes(artist)
      if (sings !== (i === correct)) bad++
    })
  }
}
check(bad === 0, `2.000 partidas: 5 preguntas, 4 opciones distintas y una sola buena (${bad} fallos)`)

// Carátulas: con la lista entera, a un jugador no se le repite ninguna hasta haberlas visto todas
const albums = FAMOUS_ALBUMS.map(([name, artist]) => ({ name, artist, cover: `x/${name}` }))
const fams = FAMOUS_ALBUMS.map(([n, a]) => `${norm(n)}|${norm(a)}`)
check(new Set(fams).size === fams.length, `Carátulas: ${FAMOUS_ALBUMS.length} álbumes, ninguno repetido en la lista`)
const seen = new Set<string>()
const shown: string[] = []
const games = Math.floor(albums.length / COVER_ROUNDS) - 6
for (let n = 0; n < games; n++) shown.push(...buildCoverQuiz(albums, seen)!.map((q) => q.round.cover!))
check(new Set(shown).size === shown.length, `${games} partidas seguidas de Carátula sin repetir portada (${shown.length} vistas)`)
let fullGames = 0
for (let n = 0; n < 30; n++) if (buildCoverQuiz(albums, seen)?.length === COVER_ROUNDS) fullGames++
check(fullGames === 30 && seen.size <= albums.length, 'Al acabarse la baraja vuelve a empezar sin quedarse sin preguntas')

if (failures) {
  console.log(`\n${failures} fallos`)
  process.exit(1)
}
console.log('\nTrivia OK')
