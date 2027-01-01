// Makes the pictures in src/assets/ from the painted originals in art-source/ (not in
// git): each original is painted on a flat green screen. This cuts the green out with a soft
// edge, trims the picture to what it shows, scales it to 3 times the size it is shown at (SCALE), and
// saves it as WebP with a clear background. It also writes sizes.json, the size of each picture, so the
// page can keep the room for a picture before it loads.
//
// Run it after a change to an original: node scripts/cut-art.js
// Chrome does the pixel work on a canvas (Playwright with the installed Chrome), so no image
// library is needed.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const SOURCE_FOLDER = new URL('../art-source/', import.meta.url)
const OUTPUT_FOLDER = new URL('../src/assets/', import.meta.url)

// The files have 3 pixels for each px on the page, so they are sharp on the best phones.
const SCALE = 3

// The biggest file we accept, in bytes. The quality goes down until the picture fits.
const MAX_BYTES = 60 * 1024

// The category pictures on one original, in a row, level with the text. names: from left to
// right, in src/assets/categories/.
function categories(source, names, height = 56) {
  return names.map((name, part) => ({
    name: `categories/${name}`,
    source,
    parts: names.length,
    part,
    height,
    centered: true,
  }))
}

// name: the picture's folder and file in src/assets/. source: the original's name. A sheet holds
// several pictures in a row: parts is how many, part which one (0 is the first from the left).
// height: the height it is shown at, in px. onPage: false for a picture that no page shows: it
// does not go in sizes.json.
// centered: the picture's weight is in the middle of the file, so a page can set it level with a
// text. The steam over a cup weighs little, so the cup itself is in the middle. height is then the
// height of the whole row on the sheet, so the pictures keep their sizes next to each other. A
// centered picture alone on its original is a sheet of one: parts 1.
// onCard: the drawing stands on a light card, as on an app icon. The card is cut out too, up to the
// dark line around the drawing.
const PICTURES = [
  { name: 'cats/stretch-day', source: 'cat-stretch-day', height: 88 },
  { name: 'cats/sleep-night', source: 'cat-sleep-night', height: 88 },
  { name: 'pages/login-door', source: 'login-door', height: 104 },
  { name: 'pages/register-key', source: 'register-key-2', height: 104 },
  { name: 'pages/start-boxes', source: 'start-boxes', height: 88 },
  { name: 'pages/points-trophies', source: 'profile-trophies', height: 88 },
  { name: 'pages/manage-toolbox', source: 'manage-toolbox', height: 88 },
  // The clipboard with ticks and a pencil, on History: the household's log book.
  { name: 'pages/stats-clipboard', source: 'chore-clipboard', height: 88 },
  // The fridge with the star chart.
  { name: 'pages/people-fridge', source: 'people-fridge', height: 88 },
  // The cottage in the settings, by day and at night with its lights on.
  { name: 'pages/settings-cottage-day', source: 'settings-cottage', parts: 2, part: 0, height: 88 },
  {
    name: 'pages/settings-cottage-night',
    source: 'settings-cottage',
    parts: 2,
    part: 1,
    height: 88,
  },
  // The sheets of category pictures, from left to right.
  ...categories('categories-a-2', ['cleaning', 'kitchen', 'bathroom', 'laundry']),
  ...categories('categories-b', ['trash', 'cats', 'errands', 'outdoors']),
  // The armchair with a blanket and a plant, next to "Home".
  ...categories('category-home', ['home']),
  // Single pictures of the category library (src/categories/categoryLibrary.js), named after their
  // category. The basket of cleaning things is for "Other".
  ...categories('category-general', ['other']),
  ...categories('category-general-toolbox', ['repairs']),
  ...categories('category-general-plant', ['plants']),
  ...categories('category-general-lamp', ['lights']),
  ...categories('category-general-books', ['homework']),
  // Lower: a full box at the full height looked heavier than the others.
  ...categories('category-general-box', ['mail'], 50),
  ...categories('categories-c', [
    'dishes',
    'cooking',
    'pantry',
    'lunch-box',
    'recycling',
    'compost',
  ]),
  ...categories('categories-d', ['vacuum', 'mopping', 'dusting', 'windows', 'ironing', 'bed']),
  ...categories('categories-e', ['shoes', 'kids', 'toys', 'sewing', 'baby', 'elderly-care']),
  ...categories('categories-f', ['dog', 'fish', 'bird', 'rabbit', 'litter-box', 'vet']),
  ...categories('categories-g', ['garden', 'lawn', 'firewood', 'snow', 'pool', 'bike']),
  ...categories('categories-h', ['car', 'hallway', 'paperwork', 'gym', 'holidays', 'tech']),
  ...categories('categories-rooms', ['office', 'living-room', 'storage']),
  ...categories('category-garage', ['garage']),
  // Lower, so they are as big as the ones on the sheet of rooms.
  ...categories('category-dining-room', ['dining-room'], 49),
  ...categories('category-porch', ['porch'], 50),
  // The calendar with ticked days next to "Your usual" on Chores, level with the category pictures.
  {
    name: 'categories/your-usual',
    source: 'usual-options',
    parts: 4,
    part: 0,
    height: 56,
    centered: true,
  },
  // The clipboard house, the third of the logo options, with no card, so it shows no light box: in
  // the header, and big for the icons (scripts/make-icons.js).
  { name: 'logo/header', source: 'logos', parts: 3, part: 2, height: 32, onCard: true },
  {
    name: 'logo/large',
    source: 'logos',
    parts: 3,
    part: 2,
    height: 140,
    onCard: true,
    onPage: false,
  },
]

// Runs in the page, so every helper is inside it. Takes a data URL of the original, returns the
// WebP as base64 and its size.
async function cutPicture({ url, height, pixelRatio, maxBytes, part, parts, centered, onCard }) {
  // How green a pixel is: up to SOLID it is all drawing, from SCREEN on all screen, and between
  // them a mix of the two. The yellow-green grass, the greenest thing we paint, is near SOLID.
  const SOLID = 40
  const SCREEN = 220
  // How light a pixel is: the card under a logo, and the dark line around the drawing on it.
  const CARD = 205
  const LINE = 60
  // The room around the drawing, in pixels of the original.
  const MARGIN = 6

  const image = new Image()
  image.src = url
  await image.decode()

  const row = parts ? findInRow() : null
  const left = row ? row.left : 0
  const w = row ? row.width : image.width
  const h = image.height
  const canvas = new OffscreenCanvas(w, h)
  const context = canvas.getContext('2d')
  context.drawImage(image, -left, 0)
  const pixels = context.getImageData(0, 0, w, h)
  const p = pixels.data
  cutScreen()
  if (onCard) {
    cutCard()
  }
  context.putImageData(pixels, 0, 0)

  const box = findDrawing()
  if (centered) {
    const reach = Math.max(box.middle - box.top, box.bottom - box.middle)
    box.top = box.middle - reach
    box.bottom = box.middle + reach
  } else if (row && !onCard) {
    // As high as the whole row, so its pictures keep their sizes next to each other. Not with a
    // card: the row is as high as the card then.
    box.top = row.top
    box.bottom = row.bottom
  }
  const cut = addMargin(box)
  const fullHeight = centered ? row.bottom - row.top + 1 + 2 * MARGIN : cut.height
  return saveAsWebp(scaleDown(cut, height / fullHeight))

  // How much green beats the other two colors.
  function greenness(data, i) {
    return data[i * 4 + 1] - Math.max(data[i * 4], data[i * 4 + 2])
  }

  // Where the picture is on a sheet with several in a row, and the top and bottom of that row.
  // The columns that show some drawing make runs. The two runs with the smallest gap join until
  // there is one run per picture. The picture is its run, with half the gap on each side.
  function findInRow() {
    const sheet = new OffscreenCanvas(image.width, image.height)
    const sheetContext = sheet.getContext('2d')
    sheetContext.drawImage(image, 0, 0)
    const { data } = sheetContext.getImageData(0, 0, image.width, image.height)
    let top = image.height
    let bottom = 0
    const runs = []
    for (let x = 0; x < image.width; x++) {
      let isDrawn = false
      for (let y = 0; y < image.height; y++) {
        if (greenness(data, y * image.width + x) <= SOLID) {
          isDrawn = true
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
      }
      const last = runs.at(-1)
      if (isDrawn && last?.right === x - 1) {
        last.right = x
      } else if (isDrawn) {
        runs.push({ left: x, right: x })
      }
    }
    if (runs.length < parts) {
      throw new Error(`found ${runs.length} pictures, not ${parts}`)
    }

    const gapAfter = (i) => runs[i + 1].left - runs[i].right
    while (runs.length > parts) {
      let smallest = 0
      for (let i = 1; i < runs.length - 1; i++) {
        if (gapAfter(i) < gapAfter(smallest)) {
          smallest = i
        }
      }
      runs.splice(smallest, 2, { left: runs[smallest].left, right: runs[smallest + 1].right })
    }

    const run = runs[part]
    // The first and the last picture have all the room up to the edge of the sheet.
    const roomBefore = part > 0 ? Math.floor(gapAfter(part - 1) / 2) : run.left
    const roomAfter = part < parts - 1 ? Math.floor(gapAfter(part) / 2) : image.width - run.right
    return {
      left: run.left - roomBefore,
      width: run.right + roomAfter - (run.left - roomBefore),
      top,
      bottom,
    }
  }

  // Every pixel that a flood from the start pixels reaches, as a list of 0 and 1.
  function flood(starts, isWall) {
    const reached = new Uint8Array(w * h)
    const next = [...starts]
    while (next.length > 0) {
      const i = next.pop()
      if (reached[i] || isWall(i)) {
        continue
      }
      reached[i] = 1
      const x = i % w
      if (x > 0) next.push(i - 1)
      if (x < w - 1) next.push(i + 1)
      if (i >= w) next.push(i - w)
      if (i < w * (h - 1)) next.push(i + w)
    }
    return reached
  }

  // Part of 1, never under 0 or over it.
  function clamp(share) {
    return Math.min(1, Math.max(0, share))
  }

  // The screen: every green pixel that a flood from the edge reaches. Pure screen green inside a
  // closed shape (the hole of a key ring) starts a flood too. The alpha of a mixed pixel is how
  // much of the drawing it holds, and taking the green out again gives the drawing's own color.
  function cutScreen() {
    const starts = []
    for (let i = 0; i < w * h; i++) {
      const isAtEdge = i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1
      if (isAtEdge || greenness(p, i) > 150) {
        starts.push(i)
      }
    }
    const isScreen = flood(starts, (i) => greenness(p, i) <= SOLID)
    for (let i = 0; i < w * h; i++) {
      if (!isScreen[i]) {
        continue
      }
      const alpha = clamp((SCREEN - greenness(p, i)) / (SCREEN - SOLID))
      if (alpha === 0) {
        p.fill(0, i * 4, i * 4 + 4)
        continue
      }
      const red = Math.min(255, p[i * 4] / alpha)
      const blue = Math.min(255, p[i * 4 + 2] / alpha)
      const green = (p[i * 4 + 1] - (1 - alpha) * 255) / alpha
      p[i * 4] = red
      // No green fringe: the edge is never greener than the grass.
      p[i * 4 + 1] = Math.max(0, Math.min(green, Math.max(red, blue) + 20))
      p[i * 4 + 2] = blue
      p[i * 4 + 3] = Math.round(alpha * 255)
    }
  }

  // The card: every light pixel that a flood from the clear edge reaches. A pixel at the edge of
  // the line is a mix of the line and the card: it gets the brown of the line, and its alpha is
  // how much of the line it holds.
  function cutCard() {
    const alphaOf = (i) => p[i * 4 + 3]
    const lightness = (i) => (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3
    const starts = []
    for (let i = 0; i < w * h; i++) {
      if (alphaOf(i) === 0) {
        starts.push(i)
      }
    }
    const isCard = flood(starts, (i) => alphaOf(i) === 255 && lightness(i) < LINE + 20)
    for (let i = 0; i < w * h; i++) {
      if (!isCard[i]) {
        continue
      }
      const alpha = alphaOf(i) < 255 ? 0 : clamp((CARD - lightness(i)) / (CARD - LINE))
      p.set([84, 50, 30, Math.round(alpha * 255)], i * 4)
    }
  }

  // The edges of what shows, and the middle of its weight from top to bottom.
  function findDrawing() {
    const found = { left: w, right: 0, top: h, bottom: 0 }
    let weight = 0
    let weightedY = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = p[(y * w + x) * 4 + 3]
        if (alpha < 12) {
          continue
        }
        weight += alpha
        weightedY += alpha * y
        found.left = Math.min(found.left, x)
        found.right = Math.max(found.right, x)
        found.top = Math.min(found.top, y)
        found.bottom = Math.max(found.bottom, y)
      }
    }
    return { ...found, middle: Math.round(weightedY / weight) }
  }

  function addMargin(edges) {
    const x = Math.max(0, edges.left - MARGIN)
    const y = Math.max(0, edges.top - MARGIN)
    const right = Math.min(w - 1, edges.right + MARGIN)
    const bottom = Math.min(h - 1, edges.bottom + MARGIN)
    return { x, y, width: right - x + 1, height: bottom - y + 1 }
  }

  // In halving steps: one big step blurs less evenly.
  function scaleDown(from, scale) {
    // The size on the page is in whole px.
    const outWidth = Math.round((from.width * scale) / pixelRatio) * pixelRatio
    const outHeight = Math.round((from.height * scale) / pixelRatio) * pixelRatio
    let source = canvas
    let { x, y, width, height: sourceHeight } = from
    function drawAt(newWidth, newHeight) {
      const smaller = new OffscreenCanvas(newWidth, newHeight)
      const smallerContext = smaller.getContext('2d')
      smallerContext.imageSmoothingQuality = 'high'
      smallerContext.drawImage(source, x, y, width, sourceHeight, 0, 0, newWidth, newHeight)
      return smaller
    }
    while (sourceHeight / 2 > outHeight) {
      source = drawAt(Math.round(width / 2), Math.round(sourceHeight / 2))
      x = 0
      y = 0
      width = source.width
      sourceHeight = source.height
    }
    return drawAt(outWidth, outHeight)
  }

  // The best quality that fits in maxBytes. When none does, the lowest one.
  async function saveAsWebp(picture) {
    for (let quality = 0.9; quality >= 0.5; quality -= 0.05) {
      const blob = await picture.convertToBlob({ type: 'image/webp', quality })
      if (blob.size <= maxBytes || quality <= 0.55) {
        const bytes = new Uint8Array(await blob.arrayBuffer())
        return {
          base64: bytes.toBase64(),
          width: picture.width,
          height: picture.height,
          quality,
        }
      }
    }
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
