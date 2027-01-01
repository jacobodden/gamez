import type { CardGame, RoundInfoChip, RoundMeta, TurnContext } from './types'

/**
 * The dealer is stored on each round as `data.dealer_player_id`. Fixed games
 * set it for every round up front; open games pass it to the next seat after
 * each round, and players can move it at will. The Session page marks the
 * dealer with a D in every dealer game.
 */

/**
 * Whether players can move the dealer: only open games, where the deal is
 * passed on round by round. Fixed games set every round's dealer up front.
 */
export function canMoveDealer(game: CardGame | undefined): boolean {
  return !!game?.usesDealer && game.roundMode === 'open'
}

export function inSeatOrder<T extends { order_index: number }>(players: readonly T[]): T[] {
  return [...players].sort((a, b) => a.order_index - b.order_index)
}

/**
 * The data an open game's next round starts with: the turn, or the dealer.
 * Without `context.previous` it is the first round.
 */
export function openRoundData(game: CardGame, context: TurnContext): Record<string, any> {
  if (game.getTurn) return game.getTurn(context)
  if (!game.usesDealer) return {}
  const { config, players, previous } = context
  const dealer = previous
    ? nextSeatId(players, previous.dealer_player_id)
    : inSeatOrder(players)[(config.first_dealer_index ?? 0) % players.length].id
  return dealer === undefined ? {} : { dealer_player_id: dealer }
}

/** Whose turn is next in a game played in turns: the next seat, or the one picked to start. */
export function turnPlayerId({ config, players, previous }: TurnContext): number {
  return (
    nextSeatId(players, previous?.thrower_id) ??
    inSeatOrder(players)[(config.first_thrower_index ?? 0) % players.length].id
  )
}

/**
 * The player after `currentId` in seat order (`order_index`), wrapping
 * around: the next dealer, or the next to throw in darts. Undefined when
 * there's no current player or they aren't seated.
 */
export function nextSeatId(
  players: readonly { id: number; order_index: number }[],
  currentId: number | undefined
): number | undefined {
  if (currentId === undefined) return undefined
  const seats = inSeatOrder(players)
  const at = seats.findIndex((p) => p.id === currentId)
  if (at === -1) return undefined
  return seats[(at + 1) % seats.length].id
}

/** The "Dealer <name>" chip for a round, if it has a dealer who's seated. */
export function dealerChip(meta: RoundMeta, players: readonly { id: number; name: string }[]): RoundInfoChip | null {
  const dealer = players.find((p) => p.id === meta.data.dealer_player_id)
  return dealer ? { key: 'dealer', label: 'Dealer', value: dealer.name } : null
}
