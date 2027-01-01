import { expect, it } from 'vitest'
import { fillCode } from './codeBlocks.js'

const CODE = `const LIMIT = 10

function add(a, b) {
  if (a > LIMIT) {
    return LIMIT
  }
  return a + b
}

  const same = 1
  const same2 = 1
`
const readFile = () => CODE
const pageWith = (fields, block = '') =>
  `Words.\n\n<!-- code: a/add.js | ${fields} -->\n${block}<!-- /code -->\n`
const fill = (fields) => fillCode(pageWith(fields), readFile)

it('shows a function to its closing bracket, with a link to its lines', () => {
  const { text, changed, problems } = fill('from: function add(')

  expect(problems).toEqual([])
  expect(changed).toEqual(['a/add.js | from: function add('])
  expect(text).toBe(
    pageWith(
      'from: function add(',
      `\`a/add.js\`: [lines 3 to 8](../a/add.js#L3-L8)

\`\`\`js
function add(a, b) {
  if (a > LIMIT) {
    return LIMIT
  }
  return a + b
}
\`\`\`
`,
    ),
  )
  expect(fillCode(text, readFile)).toEqual({ text, changed: [], problems: [] })
})

it('shows with "// ..." what is left out, between parts and at the end', () => {
  const { text } = fill('line: const LIMIT | from: if (a > LIMIT) { | to: return LIMIT')

  expect(text).toContain('[line 1](../a/add.js#L1), [lines 4 to 5](../a/add.js#L4-L5)')
  expect(text).toContain(`const LIMIT = 10
  // ...
  if (a > LIMIT) {
    return LIMIT
    // ...
`)
})

it('finds a block that is old, also when only its lines moved', () => {
  const { text } = fill('line: const LIMIT')

  const moved = fillCode(text, () => `// A new line.\n${CODE}`)

  expect(moved.changed).toEqual(['a/add.js | line: const LIMIT'])
  expect(moved.text).toContain('[line 2](../a/add.js#L2)')
})

it('treats the line ends of Windows as the same, and keeps them in the page', () => {
  const { text } = fill('from: function add(')
  const windows = (words) => words.replaceAll('\n', '\r\n')

  expect(fillCode(windows(text), () => windows(CODE))).toEqual({
    text: windows(text),
    changed: [],
    problems: [],
  })
})

it.each([
  ['line: gone()', '"gone()" is not in the file any more'],
  ['line: const same', '"const same" is there 2 times, in the lines 10, 11'],
  ['from: return a + b | to: const LIMIT', '"const LIMIT" comes before "return a + b"'],
  ['line: return a + b | line: const LIMIT', 'its parts are not in the order of the file'],
  ['line: const LIMIT | until: x', '"until: x" is not a "line: ..."'],
])('names the marker that is wrong, and leaves the page alone: %s', (fields, words) => {
  const { text, problems } = fill(fields)

  expect(text).toBe(pageWith(fields))
  expect(problems).toHaveLength(1)
  expect(problems[0]).toContain(`a/add.js | ${fields}\n`)
  expect(problems[0]).toContain(words)
})

it('refuses a marker with no end, which would take the words after it', () => {
  const page = `<!-- code: a/add.js | line: const LIMIT -->\nWords.\n${pageWith('line: return a + b')}`

  const { text, problems } = fillCode(page, readFile)

  expect(text).toBe(page)
  expect(problems).toHaveLength(1)
})

it('fills the good blocks also when another marker is wrong', () => {
  const page = pageWith('line: gone()') + pageWith('line: const LIMIT')

  const { text, changed, problems } = fillCode(page, readFile)

  expect(text).toContain('```js\nconst LIMIT = 10\n```')
  expect(changed).toEqual(['a/add.js | line: const LIMIT'])
  expect(problems).toHaveLength(1)
})
