// Puts the code of now into docs/understand.md, and fails when a marker in it is wrong.
//   npm run understand         fills the blocks and their links
//   npm run understand:check   changes nothing, and fails when a block is old too

import { refreshPage } from './understandPage.js'

const onlyCheck = process.argv.includes('--check')
const { changed, problems } = refreshPage({ onlyCheck })

if (changed.length > 0) {
  console.log(onlyCheck ? 'Old code or old line numbers at:\n' : 'Filled:\n')
  console.log(`${changed.join('\n')}\n`)
}
if (problems.length > 0) {
  console.error(`Fix these markers:\n\n${problems.join('\n')}`)
} else if (changed.length === 0) {
  console.log('docs/understand.md shows the code of now.')
} else if (onlyCheck) {
  console.error('Run "npm run understand" in frontend/, and read the words around them again.')
}
if (problems.length > 0 || (onlyCheck && changed.length > 0)) {
  process.exitCode = 1
}
