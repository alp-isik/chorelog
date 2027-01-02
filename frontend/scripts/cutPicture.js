// Cuts one picture out of its painted original, for cut-art.js: takes the green out with a soft edge,
// trims the picture to what it shows, scales it down, and makes a WebP of it with a clear background.

// Runs in the page, so every helper is inside it. Takes a data URL of the original, returns the
// WebP as base64 and its size.
export async function cutPicture({
  url,
  height,
  pixelRatio,
  maxBytes,
  part,
  parts,
  centered,
  onCard,
}) {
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
