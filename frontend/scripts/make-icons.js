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

// The light board color from src/index.css.
const BOARD = '#fff8ed'

// Without a scale, the icon is the logo as it is: a rounded tile with clear corners. With one,
// the board fills the whole square, because the phone cuts its own shape out of the icon, and
// the logo takes that part of the width. Android can cut a maskable icon down to a circle of
// 80% of its width, so the whole house must fit in that circle.
const ICONS = [
  { file: 'favicon-16.png', size: 16 },
  { file: 'favicon-32.png', size: 32 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.68 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
]

async function main() {
  const logo = await readFile(LOGO)
  const logoUrl = 'data:image/webp;base64,' + logo.toString('base64')
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 })
    for (const { file, size, scale } of ICONS) {
      const background = scale ? BOARD : 'transparent'
      const logoSize = Math.round(size * (scale ?? 1))
      await page.setViewportSize({ width: size, height: size })
      await page.setContent(`
        <style>
          body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${background} }
          img { width: ${logoSize}px; height: ${logoSize}px; display: block }
        </style>
        <img src="${logoUrl}" alt="">`)
      await page.locator('img').evaluate((img) => img.decode())
      await page.screenshot({
        path: fileURLToPath(new URL(file, PUBLIC_FOLDER)),
        // Keeps the corners of the logo clear when there is no board behind it.
        omitBackground: !scale,
      })
      console.log(`public/${file}: ${size} x ${size}`)
    }
  } finally {
    await browser.close()
  }
}

await main()
