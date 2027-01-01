// Draws app-icon/chip.svg into the two images the app is built from: the
// source of the install icons (public/pwa-icon.png) and the header logo
// (public/app-logo.png). Runs in Chromium, which draws the SVG's filters.
// `npm run generate-pwa-assets` runs this first, then makes the icons.
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('app-icon/chip.svg', 'utf8')
const browser = await chromium.launch()
async function draw(content, size, path) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body { margin: 0 } svg, img { display: block; width: 100% }</style>${content}`)
  return page.screenshot({ path, omitBackground: true })
}
const large = await draw(svg, 1024, 'public/pwa-icon.png')
// Scaled down from the large image: drawn at 128px, the grain is too coarse.
await draw(`<img src="data:image/png;base64,${large.toString('base64')}">`, 128, 'public/app-logo.png')
await browser.close()
