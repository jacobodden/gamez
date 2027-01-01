import { expect, test, type Page } from '@playwright/test'
import {
  createSession,
  enterCombos,
  expandHistory,
  expectNoHorizontalOverflow,
  finishGame,
  playerCard,
  rollTurn,
  sessionCard,
} from '../helpers/app'

const start = (page: Page, players = ['Alice', 'Bob']) =>
  createSession(page, { gameSlug: 'farkle', title: 'Dice Night', players })
const total = (page: Page, player: string) => playerCard(page, player).getByTestId('player-total')

test('farkle: bank, farkle, last turn and win', async ({ page }) => {
  await page.goto('/sessions/new')
  await page.locator('[data-game-slug="farkle"]').click()
  await page.getByTestId('session-title').fill('Dice Night')
  await page.getByTestId('player-name-input').nth(0).fill('Alice')
  await page.getByTestId('player-name-input').nth(1).fill('Bob')
  await expect(page.getByTestId('config-target_score')).toHaveValue('10000')
  await expect(page.getByTestId('config-opening_score')).toHaveValue('500')
  await page.getByTestId('config-target_score').fill('3000')
  await expect(page.getByText('First to roll')).toBeVisible()
  await page.getByTestId('first-thrower').selectOption('1')
  await page.getByTestId('start-game').click()

  const submit = page.getByTestId('submit-round')
  await expect(submit).toBeDisabled()
  await expect(playerCard(page, 'Bob').getByTestId('throwing')).toHaveText('Rolling')
  await enterCombos(page, 'Bob', ['three-4'])
  await expect(page.getByTestId('turn-status')).toHaveText('100 more to get on the board')
  await expect(submit).toBeDisabled()
  await enterCombos(page, 'Bob', ['one'])
  await expect(page.getByTestId('turn-points')).toHaveText('500')
  await expect(page.getByTestId('dice-left')).toHaveText('2 dice to roll')
  await expect(submit).toHaveText('Bank 500')
  await submit.click()
  await expect(total(page, 'Bob')).toHaveText('500')

  await rollTurn(page, 'Alice', ['three-6', 'farkle'])
  await expect(total(page, 'Alice')).toHaveText('0')
  await expect(playerCard(page, 'Alice').getByTestId('recent-round-chip')).toContainText('Farkle')

  // On the board, a single 5 is enough to bank.
  await rollTurn(page, 'Bob', ['five'])
  await expect(page.getByTestId('round-info-chip')).toHaveCount(0)
  await rollTurn(page, 'Alice', ['six-kind'])
  await expect(page.getByTestId('round-info-chip')).toHaveText('Last turn: beat 3,000')
  await enterCombos(page, 'Bob', ['farkle'])
  await expect(submit).toHaveText('Finish game')
  await submit.click()

  await expect(page.getByTestId('round-number')).toHaveText('Game complete')
  await expect(page.getByTestId('winner-panel')).toContainText('Alice wins!')
  await expect(page.getByTestId('winner-panel')).toContainText('Highest total after 3 rounds · 3,000 pts')
  await expandHistory(page)
  await expect(page.getByTestId('round-history').locator('tbody tr')).toHaveText([
    'R1Farkle500',
    'R23,00050',
    'R3—Farkle',
  ])
  await page.goto('/')
  await expect(sessionCard(page, 'Dice Night').getByTestId('session-standing')).toHaveText('Winner: Alice · 3,000')
})

test('farkle: hot dice, dice left and Back', async ({ page }) => {
  await start(page)
  const pad = page.getByTestId('farkle-pad')
  const back = pad.getByRole('button', { name: 'Back' })
  await expect(back).toBeDisabled()

  await enterCombos(page, 'Alice', ['four'])
  await expect(pad.getByTestId('combo-three-2')).toBeDisabled()
  await expect(pad.getByTestId('combo-one')).toBeEnabled()
  await enterCombos(page, 'Alice', ['one', 'five'])
  await expect(page.getByTestId('turn-status')).toHaveText('Hot dice! Roll all six, or bank')
  await expect(page.getByTestId('dice-left')).toHaveText('6 dice to roll')

  await enterCombos(page, 'Alice', ['straight', 'farkle'])
  await expect(page.getByTestId('turn-status')).toHaveText('Farkle! No points this turn')
  await expect(page.getByTestId('turn-points')).toHaveText('0')
  await expect(pad.getByTestId('combo-one')).toBeDisabled()
  await back.click()
  await expect(page.getByTestId('turn-points')).toHaveText('2,650')
  await back.click()
  await back.click()
  await expect(page.getByTestId('set-aside')).toHaveText(['4 of a kind', 'Single 1'])
  await expect(page.getByTestId('dice-left')).toHaveText('1 die to roll')
})

test('farkle: points to bank must be saved before the game can be finished', async ({ page }) => {
  await start(page)
  await rollTurn(page, 'Alice', ['four'])
  await enterCombos(page, 'Bob', ['five-kind'])
  await expect(page.getByTestId('finish-game')).toBeDisabled()
  await page.getByRole('button', { name: 'Back' }).click()
  await finishGame(page)
  await expect(page.getByTestId('winner-panel')).toContainText('Alice wins!')
})

test('farkle: undo gives the turn back', async ({ page }) => {
  await start(page)
  await rollTurn(page, 'Alice', ['four'])
  await page.getByTestId('undo-round').click()
  await expect(page.getByTestId('thrower')).toHaveText('Alice to roll')
  await expect(total(page, 'Alice')).toHaveText('0')
  await expect(page.getByTestId('set-aside')).toHaveCount(0)
})

test('farkle: the pad fits the screen, with keys at least 44px tall', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, ['Bartholomew Longname the Third', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal'])
  await expectNoHorizontalOverflow(page)
  for (const key of await page.getByTestId('farkle-pad').getByRole('button').all()) {
    expect((await key.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await key.evaluate((el) => el.scrollWidth <= el.clientWidth), await key.innerText()).toBe(true)
  }
})
