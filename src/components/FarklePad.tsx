import {
  BIG_COMBOS,
  DICE,
  SINGLES,
  TRIPLES,
  farkleEntry,
  getCombo,
  playFarkle,
  type Combo,
  type FarkleStart,
} from '../games/farkle'
import { formatPoints } from '../games/types'
import { PAD_KEY, PAD_KEY_PLAIN, type TurnPadProps } from './turnPad'

const COMBO_KEY = `${PAD_KEY} ${PAD_KEY_PLAIN} flex flex-col items-center justify-center leading-tight`

/**
 * Entry for one turn of Farkle: a key for each combination to set aside, which
 * adds its points and takes its dice, and a Farkle key that loses the turn.
 */
export default function FarklePad({ name, start, data, onChange }: TurnPadProps) {
  const entry = farkleEntry(data)
  const { combos, farkle } = entry
  const turn = playFarkle(start as FarkleStart, entry)

  function back() {
    // Back takes back the farkle before it removes a combination.
    onChange(farkle ? { combos, farkle: false } : { combos: combos.slice(0, -1), farkle })
  }

  const status = farkle
    ? 'Farkle! No points this turn'
    : turn.toOpen > 0
      ? `${formatPoints(turn.toOpen)} more to get on the board`
      : turn.hotDice
        ? 'Hot dice! Roll all six, or bank'
        : combos.length > 0
          ? 'Roll again, or bank'
          : 'Tap what you set aside'

  const comboKey = (combo: Combo, label: string, labelClass: string) => (
    <button
      key={combo.id}
      type="button"
      onClick={() => onChange({ combos: [...combos, combo.id], farkle })}
      disabled={farkle || combo.dice > turn.diceLeft}
      aria-label={`${combo.label}, ${combo.points} points`}
      data-testid={`combo-${combo.id}`}
      className={COMBO_KEY}
    >
      <span className={labelClass}>{label}</span>
      <span className="text-[11px] font-semibold text-muted">{formatPoints(combo.points)}</span>
    </button>
  )

  return (
    <section
      aria-label={`${name}'s turn`}
      data-testid="farkle-pad"
      className="mb-3 rounded-2xl border border-line bg-surface p-3"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 data-testid="thrower" className="truncate text-base font-bold text-ink">
            {name} to roll
          </h2>
          <p
            role="status"
            data-testid="turn-status"
            className={`text-sm font-semibold ${farkle ? 'text-danger' : 'text-muted'}`}
          >
            {status}
          </p>
        </div>
        <p className="flex shrink-0 items-baseline gap-1">
          <span
            data-testid="turn-points"
            className="text-[32px] leading-none font-extrabold tracking-tight text-ink tabular-nums"
          >
            {formatPoints(turn.points)}
          </span>
          <span className="text-sm font-semibold text-muted">this turn</span>
        </p>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <span aria-hidden="true" className="flex gap-1">
          {Array.from({ length: DICE }, (_, i) => (
            <span
              key={i}
              className={`h-4 w-4 rounded-[4px] border ${
                i < turn.diceLeft && !farkle ? 'border-ink bg-ink' : 'border-dashed border-line-strong'
              }`}
            />
          ))}
        </span>
        <span data-testid="dice-left" className="text-[13px] font-semibold text-muted">
          {farkle ? 'Turn over' : `${turn.diceLeft} ${turn.diceLeft === 1 ? 'die' : 'dice'} to roll`}
        </span>
      </div>

      <ol aria-label="Set aside this turn" className="mt-2 flex min-h-[26px] flex-wrap gap-1.5">
        {combos.map((id, i) => (
          <li
            key={i}
            data-testid="set-aside"
            className={`flex h-[26px] items-center rounded-md border border-line px-2 text-xs font-bold ${
              farkle ? 'text-muted line-through' : 'text-ink'
            }`}
          >
            {getCombo(id)?.label}
          </li>
        ))}
      </ol>

      <div role="group" aria-label="Dice entry" className="mt-2 space-y-1.5">
        <div className="grid grid-cols-2 gap-1.5">{SINGLES.map((c) => comboKey(c, c.label, 'text-[15px]'))}</div>
        <div role="group" aria-labelledby="three-of-a-kind">
          <p id="three-of-a-kind" className="mb-1 text-[11px] font-bold tracking-wider text-muted uppercase">
            Three of a kind
          </p>
          <div className="grid grid-cols-6 gap-1.5">
            {TRIPLES.map((c, i) => comboKey(c, `${i + 1}s`, 'text-[15px]'))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">{BIG_COMBOS.map((c) => comboKey(c, c.label, 'text-[13px]'))}</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={back}
            disabled={combos.length === 0 && !farkle}
            className={`${PAD_KEY} ${PAD_KEY_PLAIN}`}
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onChange({ combos, farkle: true })}
            disabled={farkle}
            className={`${PAD_KEY} border-line bg-surface-2 text-danger hover:border-line-strong`}
          >
            Farkle
          </button>
        </div>
      </div>
    </section>
  )
}
