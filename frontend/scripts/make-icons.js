// Makes the app icons in public/ from public/favicon.svg, so the Home Screen icon is the same
// picture as the browser tab's. Chrome draws the favicon at each size (Playwright with the
// installed Chrome).
//
// Run it after a change to the favicon: node scripts/make-icons.js
// It expects the favicon to be a <rect> (the board) with the tick on it.

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const PUBLIC_FOLDER = new URL('../public/', import.meta.url)

// Without a viewBox, the icon is the favicon as it is: a rounded frame with clear corners.
// With one, the board fills the whole square with no frame, because the phone cuts its own
// shape out of the icon. The viewBox is the part of the 32 x 32 favicon that the icon shows:
// a bigger box makes the tick smaller. Android can cut a maskable icon down to a circle of
// 80% of its width, so that one has more room around the tick.
const ICONS = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-maskable-512.png', size: 512, viewBox: '-2 -2 36 36' },
  { file: 'apple-touch-icon.png', size: 180, viewBox: '0 0 32 32' },
]

// Runs in the page. Sizes the favicon, and for an icon with a viewBox, lays the board over
// the whole box without its frame.
function prepareIcon({ size, viewBox }) {
  const svg = document.querySelector('svg')
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  if (!viewBox) {
    return
  }
  svg.setAttribute('viewBox', viewBox)
  const [x, y, width, height] = viewBox.split(' ')
  const board = svg.querySelector('rect')
  board.setAttribute('x', x)
  board.setAttribute('y', y)
  board.setAttribute('width', width)
  board.setAttribute('height', height)
  board.removeAttribute('rx')
  board.removeAttribute('stroke')
}

async function main() {
  const favicon = await readFile(new URL('favicon.svg', PUBLIC_FOLDER), 'utf8')
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    for (const icon of ICONS) {
      await page.setViewportSize({ width: icon.size, height: icon.size })
      await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>${favicon}`)
      await page.evaluate(prepareIcon, icon)
      await page.screenshot({
        path: fileURLToPath(new URL(icon.file, PUBLIC_FOLDER)),
        // Keeps the corners of the favicon clear.
        omitBackground: true,
      })
      console.log(`public/${icon.file}: ${icon.size} x ${icon.size}`)
    }
  } finally {
    await browser.close()
  }
}

await main()
