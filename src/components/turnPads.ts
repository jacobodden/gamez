import type { ComponentType } from 'react'
import DartPad from './DartPad'
import FarklePad from './FarklePad'
import type { TurnPadProps } from './turnPad'

/** The entry pad of each game played in turns, by slug. */
export const turnPads: Record<string, ComponentType<TurnPadProps>> = {
  'darts-301': DartPad,
  farkle: FarklePad,
}
