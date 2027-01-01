import { turnPlayerId } from './dealer'
import type { CardGame, PlayerScoreInput, RoundMeta } from './types'

/** Every player counts down from here. */
export const START_SCORE = 301
export const DARTS_PER_TURN = 3
export const BULL = 25

/** One thrown dart. A miss is number 0; the bull (50) is a double 25. */
export interface Dart {
  number: number
  multiplier: 1 | 2 | 3
}

export const MISS: Dart = { number: 0, multiplier: 1 }

/** What a turn starts from, stored on its round row. */
export interface TurnStart {
  thrower_id: number
  /** The thrower's score left when the turn starts. */
  to_go: number
  double_in: boolean
  double_out: boolean
}

export interface TurnResult {
  /** Score left after these darts; back to the start of the turn on a bust. */
  toGo: number
  /** Points taken off this turn; 0 on a bust. */
  scored: number
  /** Whether the player has started scoring (always true without double in). */
  isIn: boolean
  bust: boolean
  /** Reached exactly 0 by the rules, which wins the game. */
  out: boolean
  /** No more darts to throw: a bust, a win, or three darts thrown. */
  done: boolean
  /** Darts that were thrown before the turn ended. */
  used: number
}

function dartPoints(dart: Dart): number {
  return dart.number * dart.multiplier
}

/** Short name for a dart: 20, D20, T20, 25, Bull or Miss. */
export function dartLabel(dart: Dart): string {
  if (dart.number === 0) return 'Miss'
  if (dart.number === BULL && dart.multiplier === 2) return 'Bull'
  return `${['', 'D', 'T'][dart.multiplier - 1]}${dart.number}`
}

export function isValidDart(dart: Dart): boolean {
  const { number, multiplier } = dart
  if (number === 0) return multiplier === 1
  if (number === BULL) return multiplier === 1 || multiplier === 2
  return Number.isInteger(number) && number >= 1 && number <= 20 && [1, 2, 3].includes(multiplier)
}

/** Play `darts` from the start of a turn, stopping at a bust or a win. */
export function playTurn(start: TurnStart, darts: readonly Dart[]): TurnResult {
  let toGo = start.to_go
  // The dart that gets a player in always scores and can't bust, so a player
  // below the starting score is in.
  let isIn = !start.double_in || toGo < START_SCORE
  let used = 0

  for (const dart of darts.slice(0, DARTS_PER_TURN)) {
    used++
    const isDouble = dart.multiplier === 2
    if (!isIn && !isDouble) continue
    isIn = true
    toGo -= dartPoints(dart)

    const out = toGo === 0 && (isDouble || !start.double_out)
    if (out) return { toGo, scored: start.to_go, isIn, bust: false, out, done: true, used }
    // With double out, 1 left can't be finished.
    if (toGo < (start.double_out ? 2 : 1)) {
      return { toGo: start.to_go, scored: 0, isIn, bust: true, out: false, done: true, used }
    }
  }

  return {
    toGo,
    scored: start.to_go - toGo,
    isIn,
    bust: false,
    out: false,
    done: used === DARTS_PER_TURN,
    used,
  }
}

function turnStart(meta: RoundMeta): TurnStart {
  return meta.data as TurnStart
}

/** The in and out options, with their defaults: straight in, double out. */
function rules(config: Record<string, any>): Pick<TurnStart, 'double_in' | 'double_out'> {
  return { double_in: config.double_in ?? false, double_out: config.double_out ?? true }
}

function dartsOf(input: PlayerScoreInput): Dart[] {
  return input.data.darts ?? []
}

export const darts301: CardGame = {
  slug: 'darts-301',
  name: '301 Darts',
  description: 'Count down from 301, three darts a turn. The first player to reach exactly 0 wins.',
  minPlayers: 2,
  maxPlayers: 8,
  // Scores are the points taken off, so the most points is the lowest score left.
  scoreDirection: 'high',
  cardFace: 'dartboard',
  roundMode: 'open',
  turnVerb: 'throw',

  getConfigSchema: () => [
    {
      key: 'double_in',
      label: 'Double in',
      type: 'boolean',
      defaultValue: rules({}).double_in,
      description: 'Points count from your first double',
    },
    {
      key: 'double_out',
      label: 'Double out',
      type: 'boolean',
      defaultValue: rules({}).double_out,
      description: 'The dart that reaches 0 must be a double',
    },
  ],

  getRounds: () => [],
  // Darts are entered on the turn pad, not in per-player fields.
  getRoundSchema: () => [],

  getTurn(context) {
    const { config, totals } = context
    const thrower = turnPlayerId(context)
    const start: TurnStart = {
      thrower_id: thrower,
      to_go: START_SCORE - (totals.get(thrower) ?? 0),
      ...rules(config),
    }
    return start
  },

  validateRound(meta, inputs) {
    const start = turnStart(meta)
    if (inputs.length !== 1 || inputs[0].player_id !== start.thrower_id) {
      return 'Enter darts for the player whose turn it is'
    }
    const darts = dartsOf(inputs[0])
    if (!darts.every(isValidDart)) return "That dart isn't on the board"
    const turn = playTurn(start, darts)
    if (!turn.done) return 'Enter all three darts'
    if (turn.used < darts.length) return 'The turn ended before the last dart'
    return null
  },

  computeScore: (meta, inputs) =>
    inputs.map((input) => {
      const darts = dartsOf(input)
      const { scored, bust } = playTurn(turnStart(meta), darts)
      return { player_id: input.player_id, score: scored, data: { darts, bust } }
    }),

  isGameOver: (meta, results) => results.some((r) => r.score === turnStart(meta).to_go),

  getTurnAction: (meta, input) => (playTurn(turnStart(meta), dartsOf(input)).out ? 'Finish leg' : 'Next player'),

  getGoal(config) {
    const { double_in, double_out } = rules(config)
    return ['first to 0 wins', double_in && 'double in', double_out && 'double out'].filter(Boolean).join(' · ')
  },

  getScoreLabel: (data) => (data.bust ? 'Bust' : null),

  formatTotal: (total) => ({
    value: START_SCORE - total,
    unit: 'left',
    reachedGoal: total === START_SCORE,
  }),
}
