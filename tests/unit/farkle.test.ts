import { beforeEach, describe, expect, it } from 'vitest'
import { farkle, playFarkle, type FarkleStart } from '../../src/games/farkle'
import { getSession } from '../../src/db/sessions'
import { getCurrentRound, getScoreboard, submitRound, undoLastRound } from '../../src/db/rounds'
import { resetDb, startGame } from './db-helpers'

const start = (options: Partial<FarkleStart> = {}): FarkleStart => ({
  thrower_id: 1,
  banked: 0,
  opening_score: 0,
  ...options,
})
const play = (combos: string[], options?: Partial<FarkleStart>, farkled = false) =>
  playFarkle(start(options), { combos, farkle: farkled })

describe('playFarkle', () => {
  it.each([
    ['one', 100, 5],
    ['five', 50, 5],
    ['three-1', 1000, 3],
    ['three-2', 200, 3],
    ['three-3', 300, 3],
    ['three-4', 400, 3],
    ['three-5', 500, 3],
    ['three-6', 600, 3],
    ['four', 1000, 2],
    ['five-kind', 2000, 1],
    ['six-kind', 3000, 6],
    ['straight', 1500, 6],
    ['three-pairs', 1500, 6],
    ['two-triplets', 2500, 6],
  ])('%s scores %i and leaves %i dice', (combo, points, diceLeft) => {
    expect(play([combo])).toMatchObject({ points, diceLeft, hotDice: diceLeft === 6, invalid: false })
  })

  it('adds up a turn, and gives back six dice when all have scored', () => {
    expect(play(['three-4', 'one'])).toMatchObject({ points: 500, diceLeft: 2, hotDice: false })
    expect(play(['three-4', 'one', 'five', 'five'])).toMatchObject({ points: 600, diceLeft: 6, hotDice: true })
    expect(play(['three-4', 'three-2', 'straight', 'one'])).toMatchObject({ points: 2200, diceLeft: 5, hotDice: false })
  })

  it('rejects a combination that needs more dice than are left', () => {
    expect(play(['three-4', 'four']).invalid).toBe(true)
    expect(play(['one', 'straight']).invalid).toBe(true)
    expect(play(['seven']).invalid).toBe(true)
  })

  it('a farkle loses the points of the turn', () => {
    expect(play(['three-6', 'one'], {}, true)).toMatchObject({ points: 0, hotDice: false })
  })

  it('needs the minimum only until the player is on the board', () => {
    expect(play(['three-4'], { opening_score: 500 }).toOpen).toBe(100)
    expect(play(['three-4', 'one'], { opening_score: 500 }).toOpen).toBe(0)
    expect(play(['five'], { opening_score: 500, banked: 500 }).toOpen).toBe(0)
  })
})

describe('validateRound', () => {
  const check = (data: FarkleStart, entry: Record<string, any>, player_id = 1) =>
    farkle.validateRound!({ round_number: 1, hand_size: 0, data }, [{ player_id, data: entry }])

  it('accepts a bank and a farkle', () => {
    expect(check(start(), { combos: ['five'] })).toBeNull()
    expect(check(start(), { farkle: true })).toBeNull()
    expect(check(start({ opening_score: 500 }), { combos: ['one'], farkle: true })).toBeNull()
  })

  it('explains what is wrong', () => {
    expect(check(start(), {})).toMatch(/set aside/)
    expect(check(start({ opening_score: 500 }), { combos: ['one'] })).toBe('Needs 400 more to get on the board')
    expect(check(start(), { combos: ['four', 'three-1'] })).toMatch(/enough dice/)
    expect(check(start(), { combos: ['four', 'three-1'], farkle: true })).toMatch(/enough dice/)
    expect(check(start(), { combos: ['one'] }, 2)).toMatch(/who is rolling/)
  })
})

describe('a game', () => {
  beforeEach(resetDb)

  async function roll(sessionId: number, ...combos: string[]) {
    const { data_json } = await getCurrentRound(sessionId)
    const isFarkle = combos.at(-1) === 'farkle'
    return submitRound(sessionId, {
      scores: [{
        player_id: data_json.thrower_id,
        data: { combos: isFarkle ? combos.slice(0, -1) : combos, farkle: isFarkle },
      }],
    })
  }
  const totals = async (sessionId: number) => (await getScoreboard(sessionId)).players.map((p) => p.total)
  const config = { target_score: 3000, opening_score: 500 }

  it('passes the turn in seat order, from the player picked to start', async () => {
    const { sessionId, playerIds: [a, b, c] } = await startGame('farkle', ['Ann', 'Bob', 'Cat'], { first_thrower_index: 1 })
    const order: number[] = []
    for (let i = 0; i < 4; i++) {
      order.push((await getCurrentRound(sessionId)).data_json.thrower_id)
      await roll(sessionId, 'farkle')
    }
    expect(order).toEqual([b, c, a, b])
  })

  it('uses 10,000 and 500 without options, and checks the minimum again on submit', async () => {
    const { sessionId } = await startGame('farkle', ['Ann', 'Bob'])
    await expect(roll(sessionId, 'three-4')).rejects.toThrow(/100 more/)
    await roll(sessionId, 'six-kind', 'six-kind', 'six-kind')
    await roll(sessionId, 'farkle')
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ banked: 9000, opening_score: 500 })
    expect((await getCurrentRound(sessionId)).data_json.closer_id).toBeUndefined()
    await roll(sessionId, 'four')
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ to_beat: 10000, final: true })
  })

  it('marks a farkle on the scoreboard, and a farkle does not get a player on the board', async () => {
    const { sessionId } = await startGame('farkle', ['Ann', 'Bob'], config)
    await roll(sessionId, 'three-6', 'farkle')
    await roll(sessionId, 'three-6')
    const { players } = await getScoreboard(sessionId)
    expect(players.map((p) => [p.total, p.labels])).toEqual([[0, ['Farkle']], [600, [null]]])
    await expect(roll(sessionId, 'one')).rejects.toThrow(/400 more/)
  })

  it('gives every other player one last turn, and the highest total wins', async () => {
    const { sessionId, playerIds: [, bob] } = await startGame('farkle', ['Ann', 'Bob', 'Cat'], config)
    await roll(sessionId, 'four')
    expect(await roll(sessionId, 'six-kind')).toMatchObject({ complete: false })
    // Cat passes Bob, which does not give anybody another turn.
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ closer_id: bob, to_beat: 3000, final: false })
    expect(await roll(sessionId, 'six-kind', 'one')).toMatchObject({ complete: false })
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ closer_id: bob, to_beat: 3100, final: true })
    expect(await roll(sessionId, 'farkle')).toMatchObject({ complete: true })
    expect((await getSession(sessionId)).status).toBe('completed')
    expect(await totals(sessionId)).toEqual([1000, 3000, 3100])
  })

  it('undo reopens the last turn, and then the turn that reached the target', async () => {
    const { sessionId } = await startGame('farkle', ['Ann', 'Bob'], config)
    await roll(sessionId, 'six-kind')
    await roll(sessionId, 'farkle')
    await undoLastRound(sessionId)
    expect((await getSession(sessionId)).status).toBe('active')
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ final: true, to_beat: 3000 })
    await undoLastRound(sessionId)
    await roll(sessionId, 'four')
    expect((await getCurrentRound(sessionId)).data_json.final).toBeUndefined()
    expect(await roll(sessionId, 'farkle')).toMatchObject({ complete: false })
  })
})

describe('labels', () => {
  const action = (data: FarkleStart, entry: Record<string, any>) =>
    farkle.getTurnAction!({ round_number: 1, hand_size: 0, data }, { player_id: 1, data: entry })

  it('names the button that saves the turn', () => {
    expect(action(start(), {})).toBe('Bank')
    expect(action(start(), { combos: ['straight'] })).toBe('Bank 1,500')
    expect(action(start(), { farkle: true })).toBe('Next player')
    expect(action(start({ final: true }), { farkle: true })).toBe('Finish game')
  })

  it('says what to play to', () => {
    expect(farkle.getGoal!({})).toBe('play to 10,000 · 500 to get on the board')
    expect(farkle.getGoal!({ target_score: 5000, opening_score: 0 })).toBe('play to 5,000')
  })
})
