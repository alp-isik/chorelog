// Fills the code blocks of a page in docs/ from the code itself. A marker says which part to show,
// by its text and never by a line number:
//
//   <!-- code: backend/utils/logPoints.js | from: function logPoints( -->
//   <!-- /code -->
//
// - from: a text that stands on exactly one line of the file. The block starts at that line.
// - to: the same for its last line. Without it, the block ends where its bracket closes: at the
//   next line that starts with a closing bracket and is as far to the right as the first one.
// - line: in place of from and to, for a single line.
// - More of these give more parts of the same file. "// ..." shows what is left out.
//
// Between the two comments come a link to each part, and the code.

const MARKER = /<!-- code: (.*?) -->\n([\s\S]*?)<!-- \/code -->/g
const START = '<!-- code: '
const LANGUAGES = { js: 'js', jsx: 'jsx' }

const indentOf = (line) => line.length - line.trimStart().length

// "a.js | from: x | to: y" as { file, parts: [{ from, to }] }.
function readMarker(marker) {
  const [file, ...fields] = marker.split(' | ')
  const parts = []
  for (const field of fields) {
    const [, name, text] = /^(line|from|to): (.+)$/.exec(field) ?? []
    const last = parts.at(-1)
    if (name === 'line') {
      parts.push({ from: text, to: text })
    } else if (name === 'from') {
      parts.push({ from: text, to: null })
    } else if (name === 'to' && last?.to === null) {
      last.to = text
    } else {
      throw new Error(
        `"${field}" is not a "line: ...", a "from: ..." or a "to: ..." after its from`,
      )
    }
  }
  if (parts.length === 0) {
    throw new Error('it has no "line: ..." or "from: ..."')
  }
  return { file, parts }
}

// The index of the one line that has the text.
function findLine(lines, text) {
  const found = lines.flatMap((line, index) => (line.includes(text) ? [index] : []))
  if (found.length === 0) {
    throw new Error(`"${text}" is not in the file any more`)
  }
  if (found.length > 1) {
    const numbers = found.map((index) => index + 1).join(', ')
    throw new Error(`"${text}" is there ${found.length} times, in the lines ${numbers}`)
  }
  return found[0]
}

function findClosingLine(lines, start) {
  const end = lines.findIndex(
    (line, index) =>
      index > start && indentOf(line) === indentOf(lines[start]) && /^\s*[)\]}]/.test(line),
  )
  if (end === -1) {
    throw new Error(`no bracket closes after "${lines[start].trim()}": add a "to: ..."`)
  }
  return end
}

function findPart(lines, { from, to }) {
  const start = findLine(lines, from)
  const end = to === null ? findClosingLine(lines, start) : findLine(lines, to)
  if (end < start) {
    throw new Error(`"${to}" comes before "${from}"`)
  }
  return { start, end }
}

const gapLike = (line) => `${' '.repeat(indentOf(line))}// ...`

// The lines of all parts without the indent they share, with "// ..." between them, and at the
// end when the last part stops in the middle of its code.
function cutParts(lines, parts) {
  const shown = parts.flatMap(({ start, end }, index) => {
    const part = lines.slice(start, end + 1)
    return index === 0 ? part : [gapLike(part[0]), ...part]
  })
  const { start, end } = parts.at(-1)
  if (indentOf(lines[end]) > indentOf(lines[start])) {
    shown.push(gapLike(lines[end]))
  }
  const shared = Math.min(...shown.filter((line) => line.trim() !== '').map(indentOf))
  return shown.map((line) => line.slice(shared))
}

function linkTo(file, { start, end }) {
  const [first, last] = [start + 1, end + 1]
  if (first === last) {
    return `[line ${first}](../${file}#L${first})`
  }
  return `[lines ${first} to ${last}](../${file}#L${first}-L${last})`
}

// The links and the code, as they stand in the page.
function makeBlock(marker, readFile) {
  const { file, parts } = readMarker(marker)
  const lines = readFile(file).replaceAll('\r\n', '\n').split('\n')
  const found = parts.map((part) => findPart(lines, part))
  if (found.some(({ start }, index) => index > 0 && start <= found[index - 1].end)) {
    throw new Error('its parts are not in the order of the file')
  }
  return [
    `\`${file}\`: ${found.map((part) => linkTo(file, part)).join(', ')}`,
    '',
    `\`\`\`${LANGUAGES[file.split('.').at(-1)] ?? ''}`,
    ...cutParts(lines, found),
    '```',
    '',
  ].join('\n')
}

// page: the text of the page. readFile(path): the text of a file, by its path from the repo root.
// Returns { text, changed, problems }: the filled page, the markers whose code or lines are not
// the same any more, and what is wrong with a marker, in words. A block with a problem stays.
export function fillCode(page, readFile) {
  const hasCrlf = page.includes('\r\n')
  const before = page.replaceAll('\r\n', '\n')
  // A marker without its end takes the next one, and the words between them, for its code.
  if (before.split(START).length - 1 !== [...before.matchAll(MARKER)].length) {
    const problem = 'A "<!-- code: ... -->" has no "<!-- /code -->", or stands in another one.'
    return { text: page, changed: [], problems: [problem] }
  }

  const changed = []
  const problems = []
  const text = before.replace(MARKER, (whole, marker, old) => {
    try {
      const block = makeBlock(marker, readFile)
      if (block !== old) {
        changed.push(marker)
      }
      return `<!-- code: ${marker} -->\n${block}<!-- /code -->`
    } catch (error) {
      problems.push(`${marker}\n  ${error.message}.`)
      return whole
    }
  })
  return { text: hasCrlf ? text.replaceAll('\n', '\r\n') : text, changed, problems }
}
