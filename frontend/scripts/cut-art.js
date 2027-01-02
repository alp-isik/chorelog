// Makes the pictures in src/assets/ from the painted originals in art-source/ (not in git), each painted
// on a flat green screen. It also writes sizes.json, the size of each picture, so the page can keep the
// room for a picture before it loads. pictureList.js says which pictures there are, and cutPicture.js
// does the work on the pixels.
//
// Run it after a change to an original: node scripts/cut-art.js
// Chrome does the pixel work on a canvas (Playwright with the installed Chrome), so no image
// library is needed.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { cutPicture } from './cutPicture.js'
import { PICTURES } from './pictureList.js'

const SOURCE_FOLDER = new URL('../art-source/', import.meta.url)
const OUTPUT_FOLDER = new URL('../src/assets/', import.meta.url)

// The files have 3 pixels for each px on the page, so they are sharp on the best phones.
const SCALE = 3

// The biggest file we accept, in bytes. The quality goes down until the picture fits.
const MAX_BYTES = 60 * 1024

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const sizes = {}
  for (const {
    name,
    height,
    source,
    part = 0,
    parts = 0,
    centered,
    onCard,
    onPage = true,
  } of PICTURES) {
    const png = await readFile(new URL(`${source}.png`, SOURCE_FOLDER))
    const url = 'data:image/png;base64,' + png.toString('base64')
    const options = {
      url,
      height: height * SCALE,
      pixelRatio: SCALE,
      maxBytes: MAX_BYTES,
      part,
      parts,
      centered,
      onCard,
    }
    const result = await page.evaluate(cutPicture, options)
    const webp = Buffer.from(result.base64, 'base64')
    if (webp.length > MAX_BYTES) throw new Error(`${name} is ${webp.length} bytes, over the limit`)
    const file = new URL(`${name}.webp`, OUTPUT_FOLDER)
    await mkdir(new URL('.', file), { recursive: true })
    await writeFile(file, webp)
    if (onPage) sizes[name] = { width: result.width / SCALE, height: result.height / SCALE }
    const kilobytes = (webp.length / 1024).toFixed(1)
    console.log(
      `${name}: ${result.width} x ${result.height}, ${kilobytes} KB, quality ${result.quality.toFixed(2)}`,
    )
  }
  await writeFile(new URL('sizes.json', OUTPUT_FOLDER), JSON.stringify(sizes, null, 2) + '\n')
} finally {
  await browser.close()
}
