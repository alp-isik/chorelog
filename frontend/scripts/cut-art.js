// Makes the page pictures in src/assets/art/ from the painted originals in art-source/ (not in
// git): each original is painted on a flat green screen. This cuts the green out with a soft
// edge, trims the picture to what it shows, scales it to twice the size it is shown at, and saves
// it as WebP with a clear background. It also writes sizes.json, the size of each picture, so the
// page can keep the room for a picture before it loads.
//
// Run it after a change to an original: node scripts/cut-art.js
// Chrome does the pixel work on a canvas (Playwright with the installed Chrome), so no image
// library is needed.

import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const SOURCE_FOLDER = new URL('../art-source/', import.meta.url)
const OUTPUT_FOLDER = new URL('../src/assets/art/', import.meta.url)

// height: the height in pixels of the saved picture, twice the height it is shown at.
const PICTURES = [
  { name: 'cat-stretch-day', height: 220 },
  { name: 'cat-sleep-night', height: 220 },
  { name: 'login-door', height: 208 },
  { name: 'register-key', height: 208 },
  { name: 'start-boxes', height: 176 },
  { name: 'profile-trophies', height: 200 },
  { name: 'manage-toolbox', height: 208 },
  { name: 'chore-clipboard', height: 192 },
  { name: 'podium-cat', height: 88 },
]

// The biggest file we accept, in bytes. The quality goes down until the picture fits.
const MAX_BYTES = 60 * 1024

// Runs in the page. Takes a data URL of the original, returns the WebP as base64 and its size.
async function cutPicture({ url, height, maxBytes }) {
  const image = new Image()
  image.src = url
  await image.decode()
  const { width: w, height: h } = image
  const canvas = new OffscreenCanvas(w, h)
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, w, h)
  const p = pixels.data

  // How much green beats the other two colors. The screen is near 255; the drawing is below 0,
  // except the yellow-green grass, which stays under about 60.
  const greenness = (i) => p[i * 4 + 1] - Math.max(p[i * 4], p[i * 4 + 2])
  const SOLID = 40
  const SCREEN = 220

  // The screen: every green pixel that a flood from the border reaches. Pure screen green inside
  // a closed shape (the hole of a key ring) starts a flood too.
  const isScreen = new Uint8Array(w * h)
  const stack = []
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
  for (let i = 0; i < w * h; i++) if (greenness(i) > 150) stack.push(i)
  while (stack.length > 0) {
    const i = stack.pop()
    if (isScreen[i] || greenness(i) <= SOLID) continue
    isScreen[i] = 1
    const x = i % w
    if (x > 0) stack.push(i - 1)
    if (x < w - 1) stack.push(i + 1)
    if (i >= w) stack.push(i - w)
    if (i < w * (h - 1)) stack.push(i + w)
  }

  // A screen pixel is a mix of the drawing's color and the green. Its alpha is how much of the
  // drawing it holds, and taking the green out again gives the drawing's own color.
  for (let i = 0; i < w * h; i++) {
    if (!isScreen[i]) continue
    const alpha = Math.min(1, Math.max(0, (SCREEN - greenness(i)) / (SCREEN - SOLID)))
    const k = i * 4
    if (alpha === 0) {
      p[k] = p[k + 1] = p[k + 2] = p[k + 3] = 0
      continue
    }
    const red = Math.min(255, p[k] / alpha)
    const blue = Math.min(255, p[k + 2] / alpha)
    const green = (p[k + 1] - (1 - alpha) * 255) / alpha
    p[k] = red
    p[k + 2] = blue
    // No green fringe: the edge is never greener than the grass.
    p[k + 1] = Math.max(0, Math.min(green, Math.max(red, blue) + 20))
    p[k + 3] = Math.round(alpha * 255)
  }
  context.putImageData(pixels, 0, 0)

  // Trim to the pixels that show, with a small margin.
  let left = w
  let right = 0
  let top = h
  let bottom = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (p[(y * w + x) * 4 + 3] < 12) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  const MARGIN = 6
  left = Math.max(0, left - MARGIN)
  top = Math.max(0, top - MARGIN)
  right = Math.min(w - 1, right + MARGIN)
  bottom = Math.min(h - 1, bottom + MARGIN)
  const cutWidth = right - left + 1
  const cutHeight = bottom - top + 1

  // Scale down in halving steps: one big step blurs less evenly.
  let source = canvas
  let sx = left
  let sy = top
  let sw = cutWidth
  let sh = cutHeight
  const outWidth = Math.round((cutWidth * height) / cutHeight)
  while (sh / 2 > height) {
    const half = new OffscreenCanvas(Math.round(sw / 2), Math.round(sh / 2))
    const halfContext = half.getContext('2d')
    halfContext.imageSmoothingQuality = 'high'
    halfContext.drawImage(source, sx, sy, sw, sh, 0, 0, half.width, half.height)
    source = half
    sx = 0
    sy = 0
    sw = half.width
    sh = half.height
  }
  const out = new OffscreenCanvas(outWidth, height)
  const outContext = out.getContext('2d')
  outContext.imageSmoothingQuality = 'high'
  outContext.drawImage(source, sx, sy, sw, sh, 0, 0, outWidth, height)

  for (let quality = 0.9; quality >= 0.5; quality -= 0.05) {
    const blob = await out.convertToBlob({ type: 'image/webp', quality })
    if (blob.size > maxBytes && quality > 0.55) continue
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    }
    return { base64: btoa(binary), width: outWidth, height, quality }
  }
}

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const sizes = {}
  for (const { name, height } of PICTURES) {
    const png = await readFile(new URL(`${name}.png`, SOURCE_FOLDER))
    const url = 'data:image/png;base64,' + png.toString('base64')
    const result = await page.evaluate(cutPicture, { url, height, maxBytes: MAX_BYTES })
    const webp = Buffer.from(result.base64, 'base64')
    if (webp.length > MAX_BYTES) throw new Error(`${name} is ${webp.length} bytes, over the limit`)
    await writeFile(new URL(`${name}.webp`, OUTPUT_FOLDER), webp)
    sizes[name] = { width: result.width, height: result.height }
    const kilobytes = (webp.length / 1024).toFixed(1)
    console.log(
      `${name}: ${result.width} x ${result.height}, ${kilobytes} KB, quality ${result.quality.toFixed(2)}`,
    )
  }
  await writeFile(new URL('sizes.json', OUTPUT_FOLDER), JSON.stringify(sizes, null, 2) + '\n')
} finally {
  await browser.close()
}
