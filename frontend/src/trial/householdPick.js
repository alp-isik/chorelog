// Which household someone in a trial wants with their account. It stands in the address of the page
// to make one (/keep-trial?household=join), so Back goes to the question again.

const PICKS = ['keep', 'start', 'join']

export function pickPath(pick) {
  return `/keep-trial?household=${pick}`
}

// 'keep', 'start' or 'join', or null: nothing is picked yet.
export function pickInSearch(search) {
  const pick = new URLSearchParams(search).get('household')
  return PICKS.includes(pick) ? pick : null
}

// The form that /start opens after the account, 'start' or 'join', or null for its two choices.
export function formInSearch(search) {
  const pick = pickInSearch(search)
  return pick === 'keep' ? null : pick
}
