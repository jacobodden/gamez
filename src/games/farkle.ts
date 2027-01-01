import { nextSeatId, turnPlayerId } from './dealer'
import { formatPoints, type CardGame, type PlayerScoreInput, type RoundMeta } from './types'

export const DICE = 6

/** Dice that score when they are set aside together from one roll. */
export interface Combo {
  id: string
  label: string
  points: number
  /** How many dice it uses. */
  dice: number
}

/** Points for three of each face, from 1 to 6. */
const THREES = [1000, 200, 300, 400, 500, 600]

export const SINGLES: readonly Combo[] = [
  { id: 'one', label: 'Single 1', points: 100, dice: 1 },
  { id: 'five', label: 'Single 5', points: 50, dice: 1 },
]
export const TRIPLES: readonly Combo[] = THREES.map((points, i) => ({
  id: `three-${i + 1}`,
  label: `Three ${i + 1}s`,
  points,
  dice: 3,
}))
export const BIG_COMBOS: readonly Combo[] = [
  { id: 'four', label: '4 of a kind', points: 1000, dice: 4 },
  { id: 'five-kind', label: '5 of a kind', points: 2000, dice: 5 },
  { id: 'six-kind', label: '6 of a kind', points: 3000, dice: 6 },
  { id: 'straight', label: 'Straight', points: 1500, dice: 6 },
  { id: 'three-pairs', label: 'Three pairs', points: 1500, dice: 6 },
  { id: 'two-triplets', label: 'Two triplets', points: 2500, dice: 6 },
]

const COMBOS = new Map([...SINGLES, ...TRIPLES, ...BIG_COMBOS].map((c) => [c.id, c]))

export function getCombo(id: string): Combo | undefined {
  return COMBOS.get(id)
}

/** What a turn starts from, stored on its round row. */
export interface FarkleStart {
  thrower_id: number
  /** The player's total when the turn starts. */
  banked: number
  /** The least a player's first banked turn can be; 0 for no minimum. */
  opening_score: number
  /** Who reached the target, in the last turns of the game. */
  closer_id?: number
  /** In the last turns: the highest total so far. */
  to_beat?: number
  /** The game ends after this turn. */
  final?: boolean
}

/** What a player entered for a turn. */
export interface FarkleEntry {
  /** Ids of the combinations set aside, in order. */
  combos: string[]
  farkle: boolean
}

export interface FarkleTurn {
  /** Points set aside this turn; 0 after a farkle. */
  points: number
  /** Dice for the next roll: all six again after hot dice. */
  diceLeft: number
  /** Every die has just scored, so the player can roll all six again. */
  hotDice: boolean
  /** Points still needed before the first bank; 0 when the player can bank. */
  toOpen: number
  /** A combination that isn't known, or needs more dice than were left. */
  invalid: boolean
}

export function farkleEntry(data: Record<string, any>): FarkleEntry {
  return { combos: data.combos ?? [], farkle: data.farkle ?? false }
}

/** Add up a turn from what was set aside. */
export function playFarkle(start: FarkleStart, { combos, farkle }: FarkleEntry): FarkleTurn {
  let points = 0
  let diceLeft = DICE
  let invalid = false
  for (const id of combos) {
    const combo = getCombo(id)
    if (!combo || combo.dice > diceLeft) {
      invalid = true
      break
    }
    points += combo.points
    diceLeft = diceLeft - combo.dice || DICE
  }
  return {
    points: farkle ? 0 : points,
    diceLeft,
    hotDice: !farkle && combos.length > 0 && diceLeft === DICE,
    // A player with points has opened: totals never go down.
    toOpen: start.banked > 0 ? 0 : Math.max(0, start.opening_score - points),
    invalid,
  }
}

function turnStart(meta: RoundMeta): FarkleStart {
  return meta.data as FarkleStart
}

function rules(config: Record<string, any>): { target: number; opening: number } {
  return { target: config.target_score ?? 10000, opening: config.opening_score ?? 500 }
}

function play(meta: RoundMeta, input: PlayerScoreInput): FarkleEntry & FarkleTurn {
  const entry = farkleEntry(input.data)
  return { ...entry, ...playFarkle(turnStart(meta), entry) }
}

export const farkle: CardGame = {
  slug: 'farkle',
  name: 'Farkle',
  description: 'Roll six dice, set aside what scores, and bank it before you farkle. The highest total wins.',
  minPlayers: 2,
  maxPlayers: 8,
  scoreDirection: 'high',
  cardFace: 'dice',
  roundMode: 'open',
  turnVerb: 'roll',

  getConfigSchema: () => [
    {
      key: 'target_score',
      label: 'Target score',
      type: 'number',
      defaultValue: rules({}).target,
      min: 1000,
      max: 50000,
      description: 'Reaching it starts the last turns',
    },
    {
      key: 'opening_score',
      label: 'Minimum to get on the board',
      type: 'number',
      defaultValue: rules({}).opening,
      min: 0,
      max: 5000,
      description: 'For the first points you bank; 0 for none',
    },
  ],

  getRounds: () => [],
  // A turn is entered on the turn pad, not in per-player fields.
  getRoundSchema: () => [],

  getTurn(context) {
    const { config, players, totals, previous } = context
    const { target, opening } = rules(config)
    const thrower_id = turnPlayerId(context)
    const start: FarkleStart = {
      thrower_id,
      banked: totals.get(thrower_id) ?? 0,
      opening_score: opening,
    }

    const last = previous as FarkleStart | undefined
    const closer =
      last?.closer_id ?? (last && (totals.get(last.thrower_id) ?? 0) >= target ? last.thrower_id : undefined)
    if (closer === undefined) return start
    // Everyone but the closer gets one more turn, so the last one is the seat before them.
    return {
      ...start,
      closer_id: closer,
      to_beat: Math.max(...totals.values()),
      final: nextSeatId(players, thrower_id) === closer,
    }
  },

  validateRound(meta, inputs) {
    if (inputs.length !== 1 || inputs[0].player_id !== turnStart(meta).thrower_id) {
      return 'Enter the turn of the player who is rolling'
    }
    const turn = play(meta, inputs[0])
    if (turn.invalid) return "There aren't enough dice left for that"
    if (turn.farkle) return null
    if (turn.combos.length === 0) return 'Enter the dice you set aside, or Farkle'
    if (turn.toOpen > 0) return `Needs ${formatPoints(turn.toOpen)} more to get on the board`
    return null
  },

  computeScore: (meta, inputs) =>
    inputs.map((input) => {
      const { points, combos, farkle } = play(meta, input)
      return { player_id: input.player_id, score: points, data: { combos, farkle } }
    }),

  isGameOver: (meta) => turnStart(meta).final === true,

  getTurnAction(meta, input) {
    const { farkle, points } = play(meta, input)
    if (farkle) return turnStart(meta).final ? 'Finish game' : 'Next player'
    return points > 0 ? `Bank ${formatPoints(points)}` : 'Bank'
  },

  getRoundInfo(meta) {
    const { to_beat } = turnStart(meta)
    return to_beat === undefined
      ? []
      : [{ key: 'to-beat', label: 'Last turn: beat', value: formatPoints(to_beat) }]
  },

  getGoal(config) {
    const { target, opening } = rules(config)
    return [`play to ${formatPoints(target)}`, opening > 0 && `${formatPoints(opening)} to get on the board`]
      .filter(Boolean)
      .join(' · ')
  },

  getScoreLabel: (data) => (data.farkle ? 'Farkle' : null),
}
