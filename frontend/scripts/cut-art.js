// Makes the pictures in src/assets/ from the painted originals in art-source/ (not in
// git): each original is painted on a flat green screen. This cuts the green out with a soft
// edge, trims the picture to what it shows, scales it to twice the size it is shown at, and saves
// it as WebP with a clear background. It also writes sizes.json, the size of each picture, so the
// page can keep the room for a picture before it loads.
//
// Run it after a change to an original: node scripts/cut-art.js
// Chrome does the pixel work on a canvas (Playwright with the installed Chrome), so no image
// library is needed.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const SOURCE_FOLDER = new URL('../art-source/', import.meta.url)
const OUTPUT_FOLDER = new URL('../src/assets/', import.meta.url)

// name: the picture's folder and file in src/assets/. source: the original's name. A sheet holds
// several pictures in a row: parts is how many, part which one (0 is the first from the left).
// height: the height in pixels of the saved picture, twice the height it is shown at. onPage:
// false for a picture that no page shows: it does not go in sizes.json.
// centered: the picture's weight is in the middle of the file, so a page can set it level with a
// text. The steam over a cup weighs little, so the cup itself is in the middle. height is then the
// height of the whole row on the sheet, so the pictures keep their sizes next to each other. A
// centered picture alone on its original is a sheet of one: parts 1.
// onCard: the drawing stands on a light card, as on an app icon. The card is cut out too, up to the
// dark line around the drawing.

// A category picture painted alone, level with the text.
function single(name, source, height = 112) {
  return [{ name, source, parts: 1, part: 0, height, centered: true }]
}

// A sheet of category pictures in a row: names from left to right, in src/assets/categories/.
function sheet(source, names) {
  return names.map((name, part) => ({
    name: `categories/${name}`,
    source,
    parts: names.length,
    part,
    height: 112,
    centered: true,
  }))
}

const PICTURES = [
  { name: 'cats/stretch-day', source: 'cat-stretch-day', height: 176 },
  { name: 'cats/sleep-night', source: 'cat-sleep-night', height: 176 },
  { name: 'pages/login-door', source: 'login-door', height: 208 },
  { name: 'pages/register-key', source: 'register-key-2', height: 208 },
  { name: 'pages/start-boxes', source: 'start-boxes', height: 176 },
  { name: 'pages/profile-trophies', source: 'profile-trophies', height: 176 },
  { name: 'pages/manage-toolbox', source: 'manage-toolbox', height: 176 },
  // The clipboard with ticks and a pencil, on Stats: the household's log book.
  { name: 'pages/stats-clipboard', source: 'chore-clipboard', height: 176 },
  // The fridge with the star chart, the first of the two on its sheet.
  { name: 'pages/points-fridge', source: 'fridges-rainbow', parts: 2, part: 0, height: 176 },
  {
    name: 'categories/cleaning',
    source: 'categories-a',
    parts: 4,
    part: 0,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/kitchen',
    source: 'categories-a',
    parts: 4,
    part: 1,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/bathroom',
    source: 'categories-a',
    parts: 4,
    part: 2,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/laundry',
    source: 'categories-a',
    parts: 4,
    part: 3,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/trash',
    source: 'categories-b',
    parts: 4,
    part: 0,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/cats',
    source: 'categories-b',
    parts: 4,
    part: 1,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/errands',
    source: 'categories-b',
    parts: 4,
    part: 2,
    height: 112,
    centered: true,
  },
  {
    name: 'categories/outdoors',
    source: 'categories-b',
    parts: 4,
    part: 3,
    height: 112,
    centered: true,
  },
  // The armchair with a blanket and a plant, next to "Home".
  ...single('categories/home', 'category-home'),
  // Single pictures of the category library (src/categories/categoryLibrary.js), named after their
  // category. The basket of cleaning things is for "Other".
  ...single('categories/other', 'category-general'),
  ...single('categories/repairs', 'category-general-toolbox'),
  ...single('categories/plants', 'category-general-plant'),
  ...single('categories/lights', 'category-general-lamp'),
  ...single('categories/homework', 'category-general-books'),
  // Lower: a full box at the full height looked heavier than the others.
  ...single('categories/mail', 'category-general-box', 100),
  // The sheets of 6 of the category library, from left to right.
  ...sheet('categories-c', ['dishes', 'cooking', 'pantry', 'lunch-box', 'recycling', 'compost']),
  ...sheet('categories-d', ['vacuum', 'mopping', 'dusting', 'windows', 'ironing', 'bed']),
  ...sheet('categories-e', ['shoes', 'kids', 'toys', 'sewing', 'baby', 'elderly-care']),
  ...sheet('categories-f', ['dog', 'fish', 'bird', 'rabbit', 'litter-box', 'vet']),
  ...sheet('categories-g', ['garden', 'lawn', 'firewood', 'snow', 'pool', 'bike']),
  ...sheet('categories-h', ['car', 'hallway', 'paperwork', 'gym', 'holidays', 'tech']),
  // The calendar with ticked days next to "Your usual" on Chores, level with the category pictures.
  {
    name: 'categories/your-usual',
    source: 'usual-options',
    parts: 4,
    part: 0,
    height: 112,
    centered: true,
  },
  // The clipboard house, the third of the logo options: in the header with no card, so it shows no
  // light box on the dark board, and big for the icons.
  { name: 'logo/header', source: 'logos', parts: 3, part: 2, height: 64, onCard: true },
  { name: 'logo/large', source: 'logos', parts: 3, part: 2, height: 512, onPage: false },
]

// The biggest file we accept, in bytes. The quality goes down until the picture fits.
const MAX_BYTES = 60 * 1024

// Runs in the page. Takes a data URL of the original, returns the WebP as base64 and its size.
async function cutPicture({ url, height, maxBytes, part, parts, centered, onCard }) {
  const image = new Image()
  image.src = url
  await image.decode()

  // How much green beats the other two colors. The screen is near 255; the drawing is below 0,
  // except the yellow-green grass, which stays under about 60.
  const greennessIn = (data, i) => data[i * 4 + 1] - Math.max(data[i * 4], data[i * 4 + 2])
  const SOLID = 40
  const SCREEN = 220

  // A sheet holds several pictures in a row, with plain screen between them. Its columns that
  // show some drawing make runs; the two runs with the smallest gap join until there is one run
  // per picture. The picture is its run, with half the gap on each side. The pictures of a sheet
  // keep the top and bottom of the whole row (unless centered), so they keep their sizes next to
  // each other.
  let cropLeft = 0
  let cropWidth = image.width
  let sheetTop = null
  let sheetBottom = null
  if (parts) {
    const sheet = new OffscreenCanvas(image.width, image.height)
    const sheetContext = sheet.getContext('2d')
    sheetContext.drawImage(image, 0, 0)
    const data = sheetContext.getImageData(0, 0, image.width, image.height).data
    const runs = []
    for (let x = 0; x < image.width; x++) {
      let drawn = false
      for (let y = 0; y < image.height; y++) {
        if (greennessIn(data, y * image.width + x) > SOLID) continue
        drawn = true
        sheetTop = Math.min(sheetTop ?? y, y)
        sheetBottom = Math.max(sheetBottom ?? y, y)
      }
      if (!drawn) continue
      const last = runs[runs.length - 1]
      if (last && last.right === x - 1) last.right = x
      else runs.push({ left: x, right: x })
    }
    while (runs.length > parts) {
      let smallest = 0
      for (let i = 1; i < runs.length - 1; i++) {
        if (runs[i + 1].left - runs[i].right < runs[smallest + 1].left - runs[smallest].right) {
          smallest = i
        }
      }
      runs.splice(smallest, 2, { left: runs[smallest].left, right: runs[smallest + 1].right })
    }
    if (runs.length < parts) throw new Error(`found ${runs.length} pictures, not ${parts}`)
    const before = part > 0 ? runs[part].left - runs[part - 1].right : runs[part].left * 2
    const after =
      part < parts - 1
        ? runs[part + 1].left - runs[part].right
        : (image.width - runs[part].right) * 2
    cropLeft = runs[part].left - Math.floor(before / 2)
    cropWidth = runs[part].right + Math.floor(after / 2) - cropLeft
  }

  const w = cropWidth
  const h = image.height
  const canvas = new OffscreenCanvas(w, h)
  const context = canvas.getContext('2d')
  context.drawImage(image, -cropLeft, 0)
  const pixels = context.getImageData(0, 0, w, h)
  const p = pixels.data
  const greenness = (i) => greennessIn(p, i)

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

  // The card: every light pixel that a flood from the clear edge reaches. A pixel on the edge of the
  // drawing's line is a mix of the line and the card: its alpha is how much of the line it holds.
  if (onCard) {
    const CARD = 205
    const LINE = 60
    const lightness = (i) => (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3
    const isCard = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) if (p[i * 4 + 3] === 0) stack.push(i)
    while (stack.length > 0) {
      const i = stack.pop()
      if (isCard[i] || (p[i * 4 + 3] === 255 && lightness(i) < LINE + 20)) continue
      isCard[i] = 1
      const x = i % w
      if (x > 0) stack.push(i - 1)
      if (x < w - 1) stack.push(i + 1)
      if (i >= w) stack.push(i - w)
      if (i < w * (h - 1)) stack.push(i + w)
    }
    for (let i = 0; i < w * h; i++) {
      if (!isCard[i]) continue
      const k = i * 4
      const alpha = p[k + 3] < 255 ? 0 : (CARD - lightness(i)) / (CARD - LINE)
      p[k] = 84
      p[k + 1] = 50
      p[k + 2] = 30
      p[k + 3] = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    }
    // The card gave the sheet its top and bottom: the drawing has its own.
    parts = 0
  }
  context.putImageData(pixels, 0, 0)

  // Trim to the pixels that show, with a small margin.
  let left = w
  let right = 0
  let top = h
  let bottom = 0
  let weight = 0
  let weightedY = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = p[(y * w + x) * 4 + 3]
      if (alpha < 12) continue
      weight += alpha
      weightedY += alpha * y
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  const MARGIN = 6
  let scale = null
  if (centered) {
    scale = height / (sheetBottom - sheetTop + 1 + 2 * MARGIN)
    const middle = Math.round(weightedY / weight)
    const reach = Math.max(middle - top, bottom - middle)
    top = middle - reach
    bottom = middle + reach
  } else if (parts) {
    top = sheetTop
    bottom = sheetBottom
  }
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
  scale ??= height / cutHeight
  const outWidth = Math.round(cutWidth * scale)
  const outHeight = Math.round(cutHeight * scale)
  while (sh / 2 > outHeight) {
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
  const out = new OffscreenCanvas(outWidth, outHeight)
  const outContext = out.getContext('2d')
  outContext.imageSmoothingQuality = 'high'
  outContext.drawImage(source, sx, sy, sw, sh, 0, 0, outWidth, outHeight)

  for (let quality = 0.9; quality >= 0.5; quality -= 0.05) {
    const blob = await out.convertToBlob({ type: 'image/webp', quality })
    if (blob.size > maxBytes && quality > 0.55) continue
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    }
    return { base64: btoa(binary), width: outWidth, height: outHeight, quality }
  }
}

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
    const options = { url, height, maxBytes: MAX_BYTES, part, parts, centered, onCard }
    const result = await page.evaluate(cutPicture, options)
    const webp = Buffer.from(result.base64, 'base64')
    if (webp.length > MAX_BYTES) throw new Error(`${name} is ${webp.length} bytes, over the limit`)
    const file = new URL(`${name}.webp`, OUTPUT_FOLDER)
    await mkdir(new URL('.', file), { recursive: true })
    await writeFile(file, webp)
    if (onPage) sizes[name] = { width: result.width, height: result.height }
    const kilobytes = (webp.length / 1024).toFixed(1)
    console.log(
      `${name}: ${result.width} x ${result.height}, ${kilobytes} KB, quality ${result.quality.toFixed(2)}`,
    )
  }
  await writeFile(new URL('sizes.json', OUTPUT_FOLDER), JSON.stringify(sizes, null, 2) + '\n')
} finally {
  await browser.close()
}
