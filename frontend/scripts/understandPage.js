// Keeps the code in docs/understand.md the code of now. How a marker in the page works:
// codeBlocks.js. The words around the code are written by hand, and nothing here checks them.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { fillCode } from './codeBlocks.js'

const ROOT = new URL('../../', import.meta.url)
const PAGE = new URL('docs/understand.md', ROOT)
const BACKEND = new URL('backend/', ROOT)

// A merge writes its files one after the other. A refresh in the middle of it can write the old
// words of the page over the new ones, so it waits until no file has changed for this long.
const QUIET_MS = 1000

// Writes the page only when a block is old, and never with onlyCheck.
// Returns { changed, problems }, see fillCode.
export function refreshPage({ onlyCheck = false } = {}) {
  const page = readFileSync(PAGE, 'utf8')
  const { text, changed, problems } = fillCode(page, (path) =>
    readFileSync(new URL(path, ROOT), 'utf8'),
  )
  if (changed.length > 0 && !onlyCheck) {
    writeFileSync(PAGE, text)
  }
  return { changed, problems }
}

function refreshAndTell() {
  const { changed, problems } = refreshPage()
  if (changed.length > 0) {
    console.log(`docs/understand.md: ${changed.length} blocks have the code of now.`)
  }
  if (problems.length > 0) {
    console.warn(`docs/understand.md shows old code. Fix:\n${problems.join('\n')}`)
  }
}

// Vite runs it at each start of the app, build and test run, and on each save while the app runs.
// A wrong marker is only a warning here: the check in CI fails for it.
export function freshUnderstandPage() {
  return {
    name: 'fresh-understand-page',
    configResolved() {
      // The Docker image builds the app without the docs and the API.
      if (existsSync(PAGE) && existsSync(BACKEND)) {
        refreshAndTell()
      }
    },
    configureServer({ watcher }) {
      if (existsSync(PAGE) && existsSync(BACKEND)) {
        watcher.add([fileURLToPath(PAGE), fileURLToPath(BACKEND)])
        let timer
        watcher.on('change', () => {
          clearTimeout(timer)
          timer = setTimeout(refreshAndTell, QUIET_MS)
        })
      }
    },
  }
}
