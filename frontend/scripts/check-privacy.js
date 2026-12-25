// Stops with an error while the privacy page has a gap. The Dockerfile runs it, so no host gets an
// app that does not say who has the data of the people in it.

import { openFacts } from '../src/privacy/privacyFacts.js'

const open = openFacts()
if (open.length > 0) {
  console.error(`The privacy page has gaps: ${open.join(', ')}.`)
  console.error('Fill them in, in frontend/src/privacy/privacyFacts.js.')
  process.exit(1)
}
