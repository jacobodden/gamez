import { useState } from 'react'
import { BULL, DARTS_PER_TURN, MISS, dartLabel, type Dart, type TurnResult } from '../games/darts301'

const NUMBERS = [...Array.from({ length: 20 }, (_, i) => i + 1), BULL]

const KEY =
  'h-12 min-w-0 rounded-[10px] border text-base font-bold tabular-nums transition active:scale-[0.96] disabled:opacity-45 disabled:active:scale-100'
const PLAIN = 'border-line bg-surface-2 text-ink hover:border-line-strong'

/**
 * Entry for one turn of darts: three slots, the numbers, and Double and Triple
 * keys that apply to the next number only.
 */
export default function DartPad({
  name,
  turn,
  darts,
  onChange,
}: {
  name: string
  /** The turn so far, from `darts`. */
  turn: TurnResult
  darts: Dart[]
  onChange: (darts: Dart[]) => void
}) {
  const [multiplier, setMultiplier] = useState<Dart['multiplier']>(1)

  function add(dart: Dart) {
    onChange([...darts, dart])
    setMultiplier(1)
  }

  function back() {
    // Back clears a picked Double or Triple before it removes a dart.
    if (multiplier !== 1) setMultiplier(1)
    else onChange(darts.slice(0, -1))
  }

  const status = turn.bust
    ? `Bust! Back to ${turn.toGo}`
    : turn.out
      ? `${name} is out!`
      : !turn.isIn
        ? 'Needs a double to start'
        : `${turn.scored} this turn`

  const modifier = (value: 2 | 3, label: string) => (
    <button
      type="button"
      onClick={() => setMultiplier((m) => (m === value ? 1 : value))}
      aria-pressed={multiplier === value}
      disabled={turn.done}
      className={`${KEY} ${multiplier === value ? 'border-accent bg-accent text-on-accent' : PLAIN}`}
    >
      {label}
    </button>
  )

  return (
    <section
      aria-label={`${name}'s turn`}
      data-testid="dart-pad"
      className="mb-3 rounded-2xl border border-line bg-surface p-3"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 data-testid="thrower" className="truncate text-base font-bold text-ink">
            {name} to throw
          </h2>
          <p
            role="status"
            data-testid="turn-status"
            className={`text-sm font-semibold ${turn.bust ? 'text-danger' : 'text-muted'}`}
          >
            {status}
          </p>
        </div>
        <p className="flex shrink-0 items-baseline gap-1">
          <span
            data-testid="turn-to-go"
            className="text-[32px] leading-none font-extrabold tracking-tight text-ink tabular-nums"
          >
            {turn.toGo}
          </span>
          <span className="text-sm font-semibold text-muted">left</span>
        </p>
      </div>

      <ol aria-label="Darts this turn" className="mt-2.5 grid grid-cols-3 gap-1.5">
        {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
          <li
            key={i}
            data-testid="dart-slot"
            className={`flex h-10 items-center justify-center rounded-[10px] border text-base font-extrabold tabular-nums ${
              darts[i] ? 'border-line-strong text-ink' : 'border-dashed border-line text-muted'
            }`}
          >
            {darts[i] ? dartLabel(darts[i]) : '–'}
          </li>
        ))}
      </ol>

      <div role="group" aria-label="Dart entry" className="mt-2.5 space-y-1.5">
        <div className="grid grid-cols-7 gap-1.5">
          {NUMBERS.map((number) => (
            <button
              key={number}
              type="button"
              onClick={() => add({ number, multiplier })}
              // The board has no triple 25.
              disabled={turn.done || (number === BULL && multiplier === 3)}
              aria-label={dartLabel({ number, multiplier })}
              data-testid={`dart-${number}`}
              className={`${KEY} ${PLAIN}`}
            >
              {number}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {modifier(2, 'Double')}
          {modifier(3, 'Triple')}
          <button type="button" onClick={() => add(MISS)} disabled={turn.done} className={`${KEY} ${PLAIN}`}>
            Miss
          </button>
          <button
            type="button"
            onClick={back}
            disabled={darts.length === 0 && multiplier === 1}
            className={`${KEY} ${PLAIN}`}
          >
            Back
          </button>
        </div>
      </div>
    </section>
  )
}
