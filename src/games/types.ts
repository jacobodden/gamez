import { dealerChip } from './dealer'

export interface RoundMeta {
  round_number: number
  hand_size: number
  data: Record<string, any>
}

export interface InputField {
  key: string
  label: string
  type: 'number' | 'select' | 'boolean'
  options?: string[]
  min?: number
  max?: number
  scope?: 'round' | 'player'
  /**
   * Submit stays disabled until this field has a value. On a player field,
   * every player needs one; `submitRound` rejects the round otherwise.
   */
  required?: boolean
  /**
   * Enter a number field with −/+ buttons instead of typing. Suits small
   * counts with a `max`, such as a bid.
   */
  stepper?: boolean
}

export interface PlayerScoreInput {
  player_id: number
  data: Record<string, any>
}

export interface PlayerScoreResult {
  player_id: number
  score: number
  data: Record<string, any>
}

interface ConfigFieldBase {
  key: string
  label: string
  description?: string
}

export interface NumberConfigField extends ConfigFieldBase {
  type: 'number'
  defaultValue: number
  min?: number
  max?: number
}

/** An on/off option, shown as a switch. */
export interface BooleanConfigField extends ConfigFieldBase {
  type: 'boolean'
  defaultValue: boolean
}

export type ConfigField = NumberConfigField | BooleanConfigField
export type ConfigValue = number | boolean

/** What an open game needs to set up its next round or turn. */
export interface TurnContext {
  config: Record<string, any>
  players: readonly { id: number; order_index: number }[]
  /** Points so far, by player id. */
  totals: ReadonlyMap<number, number>
  /** The data of the round just played; undefined for the first. */
  previous?: Record<string, any>
}

/** A labelled fact about a round (trump, dealer, wild card...) shown as a chip. */
export interface RoundInfoChip {
  key: string
  label: string
  value: string
  /** Colour hint, e.g. red for hearts and diamonds. */
  tone?: 'red'
  /** Also show this chip in each player's round history, not just the current round. */
  history?: boolean
}

export interface RoundInfoContext {
  /** Players in the session, to name the round's dealer from its stored id. */
  players: { id: number; name: string }[]
}

export type Suit = '♠' | '♥' | '♣' | '♦'

/** A playing card that stands for the game in lists, e.g. K♠. */
export interface CardFace {
  rank: string
  suit: Suit
}

export type ScoreDirection = 'high' | 'low'
export type RoundMode = 'fixed' | 'open'

export interface CardGame {
  slug: string
  /** Display name, seeded into the `games` table. */
  name: string
  /** One-line summary shown on the game picker. */
  description: string
  minPlayers: number
  maxPlayers: number
  /** Which total wins the game. */
  scoreDirection: ScoreDirection
  /** The card (or the dartboard, or dice) shown for this game on the home screen. */
  cardFace: CardFace | 'dartboard' | 'dice'
  /** Fixed games pre-generate rounds; open games create them as they are played. */
  roundMode?: RoundMode
  /**
   * Whether the game has a dealer that rotates each round (see dealer.ts).
   * Fixed games set every round's dealer up front; open games pass the deal
   * to the next seat after each round, and players can move it at will.
   */
  usesDealer?: boolean
  getRounds(playerCount: number, config?: Record<string, any>): RoundMeta[]
  getRoundSchema(round: RoundMeta): InputField[]
  computeScore(meta: RoundMeta, inputs: PlayerScoreInput[]): PlayerScoreResult[]
  getConfigSchema(): ConfigField[]
  /**
   * Config defaults for the given player count. Use this when a default
   * depends on the table size (e.g. Up & Down's peak hand). Without it, the
   * schema's `defaultValue`s are used. See `getDefaultConfig()`.
   */
  getDefaultConfig?(playerCount: number): Record<string, number>
  /**
   * Tighter config limits for the given player count, keyed by field. The
   * schema's `min`/`max` stay the bounds for any table size; a `max` here
   * can only lower them (e.g. Up & Down's peak is limited by the deck).
   * See `getConfigMax()`.
   */
  getConfigLimits?(playerCount: number): Record<string, { max?: number }>
  /**
   * Check a round's inputs against the game's rules before scoring.
   * Returns a message explaining the problem, or `null` when the round is
   * valid. The session page calls it with partial inputs while the player is
   * typing (to disable Submit), and `submitRound` calls it again before saving.
   */
  validateRound?(meta: RoundMeta, inputs: PlayerScoreInput[]): string | null
  /**
   * Facts about a round to show as chips: the current round's chips appear
   * above the score inputs, and chips marked `history` also appear in each
   * player's round history. `meta.data` is the round's stored data, so
   * values entered while scoring (e.g. trump) show once the round is saved.
   * Leave out the dealer chip: callers use the shared `getRoundInfo(game, …)`
   * below, which adds it.
   */
  getRoundInfo?(meta: RoundMeta): RoundInfoChip[]
  /**
   * Set only by open games played in turns, where one player scores at a time
   * (301 Darts, Farkle). Each turn is a row in `rounds` with one score, and a round is
   * one turn for every player. Returns the data stored on the next turn's row,
   * with the player whose turn it is as `thrower_id`. The game also needs a
   * turn pad in `src/components/turnPads.ts`, and a `validateRound` that
   * returns `null` only when the turn can be saved.
   */
  getTurn?(context: TurnContext): { thrower_id: number }
  /** What a player does on their turn, e.g. "First to throw". */
  turnVerb?: 'throw' | 'roll'
  /** The label of the button that saves the turn entered so far. */
  getTurnAction?(meta: RoundMeta, input: PlayerScoreInput): string
  /** Whether the scores just entered end an open game (e.g. a player reached 0). */
  isGameOver?(meta: RoundMeta, results: PlayerScoreResult[]): boolean
  /** A word to show in place of a score, from its stored data (e.g. "Bust"). */
  getScoreLabel?(data: Record<string, any>): string | null
  /** What wins, for the session page's top line. Without it, "highest/lowest total wins". */
  getGoal?(config: Record<string, any>): string
  /** How a total is shown. Without it, the total itself in "pts". See `formatTotal()`. */
  formatTotal?(total: number): DisplayTotal
}

export interface DisplayTotal {
  value: number
  unit: string
  /** The player reached the score that wins, so there is nothing left to show. */
  reachedGoal?: boolean
}

/** A player's total as shown on screen, e.g. 120 "pts", or 181 "left" in 301. */
export function formatTotal(game: CardGame | undefined, total: number): DisplayTotal {
  return game?.formatTotal?.(total) ?? { value: total, unit: 'pts' }
}

/** Points with a thousands separator, e.g. 10,350. */
export function formatPoints(points: number): string {
  return points.toLocaleString('en-US')
}

/** The round a turn belongs to: round 1 is every player's first turn. */
export function roundOfTurn(turnNumber: number, playerCount: number): number {
  return Math.floor((turnNumber - 1) / Math.max(1, playerCount)) + 1
}

/**
 * The chips for a round: "Dealer <name>" first in every `usesDealer` game
 * whose round has a seated dealer, then the game's own chips.
 */
export function getRoundInfo(game: CardGame, meta: RoundMeta, context: RoundInfoContext): RoundInfoChip[] {
  const dealer = game.usesDealer ? dealerChip(meta, context.players) : null
  const own = game.getRoundInfo?.(meta) ?? []
  return dealer ? [dealer, ...own] : own
}

/** Config defaults for `game` at `playerCount`, falling back to the schema. */
export function getDefaultConfig(game: CardGame, playerCount: number): Record<string, ConfigValue> {
  const defaults: Record<string, ConfigValue> = {}
  for (const field of game.getConfigSchema()) {
    defaults[field.key] = field.defaultValue
  }
  return { ...defaults, ...game.getDefaultConfig?.(playerCount) }
}

/**
 * The largest value `field` takes at `playerCount`: the schema's `max`, lowered
 * by the game's `getConfigLimits` when there is at least one player.
 */
export function getConfigMax(
  game: CardGame | undefined,
  field: ConfigField,
  playerCount: number
): number | undefined {
  if (field.type !== 'number') return undefined
  const limit = playerCount >= 1 ? game?.getConfigLimits?.(playerCount)[field.key]?.max : undefined
  if (limit === undefined) return field.max
  return field.max === undefined ? limit : Math.min(field.max, limit)
}
