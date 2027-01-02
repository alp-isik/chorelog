// Makes the favicons and the app icons in public/ from the logo, src/assets/logo/large.webp
// (made by scripts/cut-art.js), so the browser tab and the Home Screen show the same picture.
// Chrome draws the logo at each size (Playwright with the installed Chrome).
//
// Run it after a change to the logo: node scripts/make-icons.js

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const LOGO = new URL('../src/assets/logo/large.webp', import.meta.url)
const PUBLIC_FOLDER = new URL('../public/', import.meta.url)

// The light board color from src/styles/colors-and-sizes.css.
const BOARD = '#e1e4e7'

// scale: the part of the icon that the house takes. tile: what is behind it. None in a browser
// tab, where the house alone is as big as it can be. 'rounded' has clear corners. 'square' fills
// the whole icon, because the phone cuts its own shape out of it. Android can cut a maskable icon
// down to a circle of 80% of its width, so the whole house must fit in that circle.
const ICONS = [
  { file: 'favicon-16.png', size: 16, scale: 1 },
  { file: 'favicon-32.png', size: 32, scale: 1 },
  { file: 'icon-192.png', size: 192, scale: 0.8, tile: 'rounded' },
  { file: 'icon-512.png', size: 512, scale: 0.8, tile: 'rounded' },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.6, tile: 'square' },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.78, tile: 'square' },
]

async function main() {
  const logo = await readFile(LOGO)
  const logoUrl = 'data:image/webp;base64,' + logo.toString('base64')
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    for (const { file, size, scale, tile } of ICONS) {
      const logoSize = Math.round(size * scale)
      await page.setViewportSize({ width: size, height: size })
      await page.setContent(`
        <style>
          body { margin: 0; background: transparent }
          div { height: 100vh; display: grid; place-items: center }
          .rounded, .square { background: ${BOARD} }
          .rounded { border-radius: 22% }
          img { width: ${logoSize}px; height: ${logoSize}px; object-fit: contain; display: block }
        </style>
        <div class="${tile ?? ''}"><img src="${logoUrl}" alt=""></div>`)
      await page.locator('img').evaluate((img) => img.decode())
      await page.screenshot({
        path: fileURLToPath(new URL(file, PUBLIC_FOLDER)),
        // Clear where there is no tile.
        omitBackground: true,
      })
      console.log(`public/${file}: ${size} x ${size}`)
    }
  } finally {
    await browser.close()
  }
}

await main()
