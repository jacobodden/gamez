/** What the session page gives the pad for a turn (see `turnPads`). */
export interface TurnPadProps {
  /** The player whose turn it is. */
  name: string
  /** What the turn starts from: the round's data, from the game's `getTurn`. */
  start: Record<string, any>
  /** What is entered so far, as the game's `computeScore` reads it. Empty at first. */
  data: Record<string, any>
  onChange: (data: Record<string, any>) => void
}

export const PAD_KEY =
  'h-12 min-w-0 rounded-[10px] border text-base font-bold tabular-nums transition active:scale-[0.96] disabled:opacity-45 disabled:active:scale-100'
export const PAD_KEY_PLAIN = 'border-line bg-surface-2 text-ink hover:border-line-strong'
