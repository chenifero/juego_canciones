import type { MeState, PublicState } from '../../../shared/types.ts'

/** ¿Es esta canción una de las dos finalistas del VS en marcha? */
export function isFinalist(state: PublicState, id: string | null | undefined): boolean {
  return !!id && state.phase === 'duel' && !!state.duel && (state.duel.aId === id || state.duel.bId === id)
}

/**
 * ¿Pidió este jugador una de las dos finalistas? El VS es solo de esas dos personas:
 * los demás no lo ven y siguen jugando y pidiendo como siempre.
 */
export function inMyDuel(state: PublicState, me: MeState | null): boolean {
  return isFinalist(state, me?.activeRequestId)
}

/** ¿Está esta canción en el VS y no es tuya? Entonces no puedes votarla ni jugar por ella (sí darle una dosis). */
export function closedForMe(state: PublicState, me: MeState | null, id: string | null | undefined): boolean {
  return isFinalist(state, id) && me?.activeRequestId !== id
}
