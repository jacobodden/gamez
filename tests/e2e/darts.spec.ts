import { expect, test } from '@playwright/test'
import {
  createSession,
  enterDarts,
  expandHistory,
  expectNoHorizontalOverflow,
  expectPlayerTotal,
  finishGame,
  playerCard,
  sessionCard,
  throwTurn,
} from '../helpers/app'

const BIG = ['T20', 'T20', 'T20']
const start = (page: import('@playwright/test').Page, players = ['Alice', 'Bob']) =>
  createSession(page, { gameSlug: 'darts-301', title: 'Pub Night', players })

test('301: count down, bust, undo, and win on a double', async ({ page }) => {
  await start(page)
  const submit = page.getByTestId('submit-round')
  await expect(submit).toBeDisabled()
  await expect(playerCard(page, 'Alice').getByTestId('throwing')).toBeVisible()

  await enterDarts(page, 'Alice', BIG)
  await expect(page.getByTestId('turn-to-go')).toHaveText('121')
  await expectPlayerTotal(page, 'Alice', 301)
  await submit.click()
  await expectPlayerTotal(page, 'Alice', 121)
  await expect(page.getByTestId('round-number')).toHaveText('Round 1')

  await throwTurn(page, 'Bob', ['5', 'Miss', '25'])
  await expectPlayerTotal(page, 'Bob', 271)
  await expect(page.getByTestId('round-number')).toHaveText('Round 2')

  // 121 - 120 leaves 1, which can't be finished on a double.
  await enterDarts(page, 'Alice', ['T20', 'T20'])
  await expect(page.getByTestId('turn-status')).toHaveText('Bust! Back to 121')
  await expect(page.getByTestId('dart-20')).toBeDisabled()
  await submit.click()
  await expectPlayerTotal(page, 'Alice', 121)
  await expect(playerCard(page, 'Alice').getByTestId('recent-round-chip').first()).toContainText('Bust')

  await page.getByTestId('undo-round').click()
  await enterDarts(page, 'Alice', ['T20', 'T7', 'D20'])
  await expect(submit).toHaveText('Finish leg')
  await submit.click()

  await expect(page.getByTestId('round-number')).toHaveText('Game complete')
  await expect(page.getByTestId('winner-panel')).toContainText('Alice wins!')
  await expect(page.getByTestId('winner-panel')).toContainText('Out in 2 rounds')
  await expandHistory(page)
  await expect(page.getByTestId('round-history').locator('tbody tr')).toHaveText(['R118030', 'R2121—'])

  await page.goto('/')
  await expect(sessionCard(page, 'Pub Night').getByTestId('session-standing')).toHaveText('Winner: Alice')
})

test('301: Back clears a picked modifier, then removes darts', async ({ page }) => {
  await start(page)
  await enterDarts(page, 'Alice', ['T20'])
  const pad = page.getByTestId('dart-pad')
  await pad.getByRole('button', { name: 'Triple' }).click()
  await expect(pad.getByTestId('dart-25')).toBeDisabled()
  await pad.getByRole('button', { name: 'Back' }).click()
  await expect(pad.getByTestId('dart-25')).toBeEnabled()
  await expect(page.getByTestId('turn-to-go')).toHaveText('241')
  await pad.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByTestId('turn-to-go')).toHaveText('301')
})

test('301: double in, straight out and first to throw', async ({ page }) => {
  await page.goto('/sessions/new')
  await page.locator('[data-game-slug="darts-301"]').click()
  await page.getByTestId('player-name-input').nth(0).fill('Alice')
  await page.getByTestId('player-name-input').nth(1).fill('Bob')
  const doubleIn = page.getByRole('switch', { name: 'Double in' })
  const doubleOut = page.getByRole('switch', { name: 'Double out' })
  await expect(doubleIn).toHaveAttribute('aria-checked', 'false')
  await expect(doubleOut).toHaveAttribute('aria-checked', 'true')
  await doubleIn.click()
  await doubleOut.click()
  await page.getByTestId('first-thrower').selectOption('1')
  await page.getByTestId('start-game').click()

  await expect(page.getByTestId('turn-status')).toHaveText('Needs a double to start')
  await throwTurn(page, 'Bob', ['T20', 'D20', 'T20'])
  await expectPlayerTotal(page, 'Bob', 201)
  await throwTurn(page, 'Alice', ['20', '20', '20'])
  await expectPlayerTotal(page, 'Alice', 301)
  await throwTurn(page, 'Bob', BIG)
  await throwTurn(page, 'Alice', ['Miss', 'Miss', 'Miss'])
  await throwTurn(page, 'Bob', ['20', '1'])
  await expect(page.getByTestId('winner-panel')).toContainText('Bob wins!')
})

test('301: finishing early gives the win to the lowest score left', async ({ page }) => {
  await start(page)
  await throwTurn(page, 'Alice', ['1', '1', '1'])
  await throwTurn(page, 'Bob', BIG)
  await finishGame(page)
  await expect(page.getByTestId('winner-panel')).toContainText('Bob wins!')
  await expect(page.getByTestId('winner-panel')).toContainText('Lowest score left after 1 round · 121 left')
})

test('301: the pad fits the screen, with keys at least 44px tall', async ({ page }) => {
  await start(page, ['Bartholomew Longname the Third', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal'])
  await expectNoHorizontalOverflow(page)
  for (const key of await page.getByTestId('dart-pad').getByRole('button').all()) {
    expect((await key.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})

test('301: a winning turn must be saved before the game can be finished', async ({ page }) => {
  await start(page)
  await throwTurn(page, 'Alice', BIG)
  await throwTurn(page, 'Bob', ['1', '1', '1'])
  await expect(page.getByTestId('finish-game')).toBeEnabled()
  await enterDarts(page, 'Alice', ['T20', 'T7', 'D20'])
  await expect(page.getByTestId('finish-game')).toBeDisabled()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByTestId('finish-game')).toBeEnabled()
})

test('301: darts entered for a turn saved in another tab do not pass to the next player', async ({ page, context }) => {
  await start(page)
  await enterDarts(page, 'Alice', ['T20', 'T20'])
  const other = await context.newPage()
  await other.goto(page.url())
  await throwTurn(other, 'Alice', ['1', '1', '1'])
  await expect(page.getByTestId('thrower')).toHaveText('Bob to throw')
  await expect(page.getByTestId('turn-to-go')).toHaveText('301')
  await expect(page.getByTestId('dart-slot')).toHaveText(['–', '–', '–'])
})
