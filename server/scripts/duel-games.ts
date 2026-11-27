/**
 * Prueba de los juegos sorpresa del VS, directamente sobre el motor (sin servidor):
 * los dos equipos juegan al mismo juego y en el mismo orden, sin gastar créditos,
 * y no empieza un juego que no da tiempo a terminar.
 */
import { Engine } from '../src/engine.ts'

let failures = 0
const check = (cond: unknown, msg: string) => {
  console.log(`${cond ? '✅' : '❌'} ${msg}`)
  if (!cond) failures++
}
const track = (id: string, durationMs = 200_000) => ({ id, title: id, artist: 'x', album: 'x', cover: '', durationMs, explicit: false, uri: `spotify:track:${id}` })

const e = new Engine()
e.openNight()
const code = e.code
const ana = e.join('Ana', 'd-ana', code)
const bea = e.join('Bea', 'd-bea', code)
const uA = e.auth(ana.token)!
const uB = e.auth(bea.token)!
const now = Date.now()
// Suena una canción, y en la ronda siguiente entran las dos peticiones
e.onPlayback('ok', { track: track('t0'), progressMs: 0, isPlaying: true, at: now })
const ra = e.requestSong(uA, track('a') as never)
const rb = e.requestSong(uB, track('b') as never)
// Carlos pide una tercera; Dani se une al equipo de Ana
const carlos = e.join('Carlos', 'd-carlos', code)
const dani = e.join('Dani', 'd-dani', code)
const uC = e.auth(carlos.token)!
const uD = e.auth(dani.token)!
const rc = e.requestSong(uC, track('c') as never)
e.support(uD, ra.id)

// VS de 60 s que acaba de empezar (cierre a 20 s del final)
e.updateSettings({ duelWindowMs: 60_000, lockBeforeEndMs: 20_000 })
const dur = 200_000
e.onPlayback('ok', { track: track('t0'), progressMs: dur - 20_000 - 59_000, isPlaying: true, at: Date.now() })
check(e.phase === 'duel', 'Empieza el VS')
const games = e.duel!.games
check(e.duel!.aId === ra.id && e.duel!.bId === rb.id, 'VS: Ana contra Bea')
// Ya en el VS, Bea se pone a ayudar a la de Carlos
e.support(uB, rc.id)
check(games.length > 0, `El VS tiene juegos sorpresa: ${games.join(', ')}`)

const energyA = e.energyLeft(uA)
const sA = e.startGame(uA, 'trivia', [{ id: 'x', name: 'x', artist: 'y', cover: '' }] as never)
const sB = e.startGame(uB, 'tap', [{ id: 'x', name: 'x', artist: 'y', cover: '' }] as never)
// Sin carátulas (prueba sin Spotify), la Carátula se salta igual para los dos; la Trivia tiene su banco
const playable = games.filter((g) => g !== 'cover')
check(sA.game === sB.game && sA.game === playable[0], `Los dos equipos juegan al mismo: ${sA.game} / ${sB.game}`)
const sA2 = e.startGame(uA, 'memory')
const sB2 = e.startGame(uB, 'reflex')
check(sA2.game === sB2.game && sA2.game === playable[1], `El siguiente también es el mismo para los dos: ${sA2.game} / ${sB2.game}`)
check(sA.duel === true, 'La partida va marcada como del VS')
check(e.energyLeft(uA) === energyA, 'Las partidas del VS no gastan créditos')
check(sA.requestId === ra.id && sB.requestId === rb.id, 'Cada uno juega para su canción (Bea, aunque ayudaba a otra)')
check(e.inDuel(uA) && e.inDuel(uB) && !e.inDuel(uC) && !e.inDuel(uD), 'El VS es solo de quienes pidieron las finalistas')

// Los demás siguen a lo suyo: Carlos juega por la suya, que no está en el VS
const sC = e.startGame(uC, 'tap')
check(!sC.duel && sC.requestId === rc.id, 'Carlos juega una partida normal por la suya durante el VS')
const errCode = (fn: () => unknown) => {
  try {
    fn()
    return ''
  } catch (err) {
    return (err as { code: string }).code
  }
}
// Dani está en el equipo de Ana, pero no la pidió: en el VS no juega por ella
check(errCode(() => e.startGame(uD, 'tap')) === 'FROZEN', 'Dani (equipo de Ana) no juega por una finalista')
const pointsA = e.requests.get(ra.id)!.points
const vote = e.support(uD, ra.id)
check(vote.points === 0 && e.requests.get(ra.id)!.points === pointsA, 'Ni la vota')
e.support(uD, rc.id)
const sD = e.startGame(uD, 'tap')
check(!sD.duel && sD.requestId === rc.id, 'Pero sí se cambia a otra canción y juega por ella')

// La dosis vale para cualquier canción del ranking
const d1 = e.createDose()
const dA = e.redeemDose(uC, d1.code, ra.id)
check(dA.points === d1.points * 2, `Dosis a una finalista desde fuera del VS: +${dA.points} (×2)`)
const d2 = e.createDose()
const dC = e.redeemDose(uD, d2.code, rc.id)
check(dC.points === d2.points, `Dosis a una canción fuera del VS: +${dC.points}`)

// A falta de 10 s ya no da tiempo a ningún juego
e.onPlayback('ok', { track: track('t0'), progressMs: dur - 20_000 - 10_000, isPlaying: true, at: Date.now() })
let noTime = ''
try {
  e.startGame(uA, 'tap')
} catch (err) {
  noTime = (err as { code: string }).code
}
check(noTime === 'NO_TIME', 'Si no da tiempo a terminarlo, no empieza otro juego')

if (failures) {
  console.log(`\n${failures} fallos`)
  process.exit(1)
}
console.log('\nJuegos del VS OK')
