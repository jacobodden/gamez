import { beforeEach, describe, expect, it } from 'vitest'
import { dartLabel, darts301, isValidDart, playTurn, type Dart, type TurnStart } from '../../src/games/darts301'
import { roundOfTurn } from '../../src/games/types'
import { finishSession, getSession, listSessions } from '../../src/db/sessions'
import { getCurrentRound, getScoreboard, submitRound, undoLastRound } from '../../src/db/rounds'
import { resetDb, startGame } from './db-helpers'

const s = (number: number): Dart => ({ number, multiplier: 1 })
const d = (number: number): Dart => ({ number, multiplier: 2 })
const t = (number: number): Dart => ({ number, multiplier: 3 })
const miss = s(0)

const start = (to_go: number, options: Partial<TurnStart> = {}): TurnStart => ({
  thrower_id: 1,
  to_go,
  double_in: false,
  double_out: true,
  ...options,
})

describe('darts', () => {
  it('knows which darts are on the board', () => {
    for (const dart of [s(1), d(20), t(20), s(25), d(25), miss]) expect(isValidDart(dart)).toBe(true)
    for (const dart of [t(25), s(21), s(-1), d(0), s(1.5)]) expect(isValidDart(dart)).toBe(false)
  })

  it('names darts', () => {
    expect([s(5), d(16), t(20), s(25), d(25), miss].map(dartLabel)).toEqual(
      ['5', 'D16', 'T20', '25', 'Bull', 'Miss'],
    )
  })
})

describe('playTurn', () => {
  it('counts down, and is done after three darts', () => {
    expect(playTurn(start(301), [t(20), t(20)])).toMatchObject({ toGo: 181, scored: 120, done: false })
    expect(playTurn(start(301), [t(20), t(20), t(20)])).toMatchObject({ toGo: 121, scored: 180, done: true })
    expect(playTurn(start(301), [miss, miss, miss])).toMatchObject({ toGo: 301, scored: 0, done: true, bust: false })
  })

  it('busts below 0 and takes back the whole turn', () => {
    expect(playTurn(start(50), [s(20), t(20)])).toMatchObject({ toGo: 50, scored: 0, bust: true, done: true, used: 2 })
  })

  it('with double out, busts on 1 left and on 0 without a double', () => {
    expect(playTurn(start(21), [s(20)])).toMatchObject({ bust: true, out: false })
    expect(playTurn(start(20), [s(20)])).toMatchObject({ bust: true, out: false })
    expect(playTurn(start(22), [s(20)])).toMatchObject({ bust: false, toGo: 2, done: false })
  })

  it('with double out, wins on a double and on the bull', () => {
    expect(playTurn(start(40), [d(20)])).toMatchObject({ out: true, scored: 40, toGo: 0, done: true })
    expect(playTurn(start(50), [d(25)])).toMatchObject({ out: true })
  })

  it('with straight out, wins on any dart and can leave 1', () => {
    const straight = { double_out: false }
    expect(playTurn(start(20, straight), [s(20)])).toMatchObject({ out: true })
    expect(playTurn(start(21, straight), [s(20)])).toMatchObject({ bust: false, toGo: 1 })
    expect(playTurn(start(19, straight), [s(20)])).toMatchObject({ bust: true })
  })

  it('with double in, scores from the first double', () => {
    const doubleIn = { double_in: true }
    expect(playTurn(start(301, doubleIn), [t(20), s(20), s(5)])).toMatchObject({ scored: 0, isIn: false, bust: false, done: true })
    expect(playTurn(start(301, doubleIn), [t(20), d(10), s(5)])).toMatchObject({ scored: 25, isIn: true })
    expect(playTurn(start(301, doubleIn), [miss, s(20), d(20)])).toMatchObject({ scored: 40, isIn: true })
    expect(playTurn(start(261, doubleIn), [s(20)])).toMatchObject({ scored: 20, isIn: true })
  })
})

describe('validateRound', () => {
  const meta = (data: TurnStart) => ({ round_number: 1, hand_size: 0, data })
  const check = (data: TurnStart, darts: Dart[], player_id = 1) =>
    darts301.validateRound!(meta(data), [{ player_id, data: { darts } }])

  it('accepts only whole turns by the thrower', () => {
    expect(check(start(301), [s(1), s(2), s(3)])).toBeNull()
    expect(check(start(40), [d(20)])).toBeNull()
    expect(check(start(301), [s(1), s(2)])).toMatch(/three darts/)
    expect(check(start(301), [s(1), s(2), s(3), s(4)])).toMatch(/ended/)
    expect(check(start(40), [d(20), s(1)])).toMatch(/ended/)
    expect(check(start(301), [s(1), s(2), t(25)])).toMatch(/board/)
    expect(check(start(301), [s(1), s(2), s(3)], 2)).toMatch(/turn/)
  })
})

it('groups turns into rounds', () => {
  expect([1, 2, 3, 4, 6, 7].map((n) => roundOfTurn(n, 3))).toEqual([1, 1, 1, 2, 2, 3])
})

describe('a 301 session', () => {
  beforeEach(resetDb)

  /** Throw for whoever's turn it is; returns their id. */
  async function throwDarts(sessionId: number, darts: Dart[]) {
    const { data_json } = await getCurrentRound(sessionId)
    const result = await submitRound(sessionId, { scores: [{ player_id: data_json.thrower_id, data: { darts } }] })
    return { thrower: data_json.thrower_id as number, ...result }
  }
  const big = [t(20), t(20), t(20)]

  it('starts with the chosen player and passes the turn, wrapping around', async () => {
    const { sessionId, playerIds: [a, b, c] } = await startGame('darts-301', ['Ann', 'Bob', 'Cat'], { first_thrower_index: 1 })
    const order: number[] = []
    for (let i = 0; i < 4; i++) order.push((await throwDarts(sessionId, [s(1), s(1), s(1)])).thrower)
    expect(order).toEqual([b, c, a, b])
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ thrower_id: c, to_go: 298 })
  })

  it('lists each player\'s own turns, with busts', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'])
    await throwDarts(sessionId, big)
    await throwDarts(sessionId, [s(5), s(5), s(5)])
    await throwDarts(sessionId, [t(20), t(20)])
    const { players } = await getScoreboard(sessionId)
    expect(players[0]).toMatchObject({ scores: [180, 0], labels: [null, 'Bust'], total: 180 })
    expect(players[1]).toMatchObject({ scores: [15], labels: [null], total: 15 })
  })

  it('ends when a player checks out, and undo gives them the turn back', async () => {
    const { sessionId, playerIds: [ann] } = await startGame('darts-301', ['Ann', 'Bob'])
    await throwDarts(sessionId, big)
    await throwDarts(sessionId, [miss, miss, miss])
    const win = await throwDarts(sessionId, [t(20), t(7), d(20)])
    expect(win.complete).toBe(true)
    expect((await getSession(sessionId)).status).toBe('completed')
    let [summary] = await listSessions()
    expect(summary).toMatchObject({ standing: { names: ['Ann'], total: 301 }, rounds_scored: 2 })

    await undoLastRound(sessionId)
    ;[summary] = await listSessions()
    expect(summary).toMatchObject({ status: 'active', rounds_scored: 1 })
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ thrower_id: ann, to_go: 121 })
  })

  it('undo after a bust gives the same player the same score', async () => {
    const { sessionId, playerIds: [ann] } = await startGame('darts-301', ['Ann', 'Bob'])
    await throwDarts(sessionId, big)
    await throwDarts(sessionId, big)
    await throwDarts(sessionId, [t(20), t(20)])
    await undoLastRound(sessionId)
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ thrower_id: ann, to_go: 121 })
  })

  it('counts a round once everyone has thrown', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'])
    const scored = async () => (await listSessions())[0].rounds_scored
    expect(await scored()).toBe(0)
    await throwDarts(sessionId, big)
    expect(await scored()).toBe(0)
    await throwDarts(sessionId, big)
    expect(await scored()).toBe(1)
  })

  it('counts players who have not thrown yet in the standing', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'])
    expect((await listSessions())[0].standing).toBeNull()
    await throwDarts(sessionId, [miss, miss, miss])
    expect((await listSessions())[0].standing).toEqual({ names: ['Ann', 'Bob'], total: 0 })
  })

  it('keeps the double in and out options', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'], { double_in: true, double_out: false })
    await throwDarts(sessionId, big)
    const { players } = await getScoreboard(sessionId)
    expect(players[0].total).toBe(0)
    expect((await getCurrentRound(sessionId)).data_json).toMatchObject({ double_in: true, double_out: false })
  })

  it('rejects an unfinished turn without saving it', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'])
    await expect(throwDarts(sessionId, [s(1)])).rejects.toThrow(/three darts/)
    expect((await getScoreboard(sessionId)).players[0].scores).toEqual([])
  })

  it('can finish early: the lowest score left wins', async () => {
    const { sessionId } = await startGame('darts-301', ['Ann', 'Bob'])
    await throwDarts(sessionId, [s(1), s(1), s(1)])
    await throwDarts(sessionId, big)
    await finishSession(sessionId)
    expect((await listSessions())[0]).toMatchObject({ status: 'completed', standing: { names: ['Bob'], total: 180 } })
  })
})
