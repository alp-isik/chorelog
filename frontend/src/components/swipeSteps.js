// How far a row of choices (SwipeRow.jsx) scrolls: to the pick, and for its arrows.

// The room at each end of the row where a choice is not in full sight: the fade, and with a
// mouse the arrow. The style sheet knows how wide that is.
function endRoom(row) {
  return parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0
}

// Scrolls the row only as far as the picked choice needs. behavior: 'instant', or 'auto' for
// the one of the style sheet. With a whole floor picked, no choice in the row is on.
export function showPicked(row, behavior) {
  const choice = row.querySelector(':checked')?.parentElement
  if (!choice) {
    return
  }
  const mostLeft = choice.offsetLeft - endRoom(row)
  const leastLeft = choice.offsetLeft + choice.offsetWidth + endRoom(row) - row.clientWidth
  // A choice wider than the row shows its start.
  row.scrollTo({ left: Math.min(Math.max(row.scrollLeft, leastLeft), mostLeft), behavior })
}

// How far an arrow scrolls at least: a choice that is wider than the row must not stop it.
const LEAST_STEP_PX = 40

// The first choice that is cut at the right comes to the left end, so no choice is skipped.
export function showMoreRight(row) {
  const end = row.scrollLeft + row.clientWidth - endRoom(row)
  const choices = [...row.querySelectorAll('label')]
  const next = choices.find((choice) => choice.offsetLeft + choice.offsetWidth > end)
  const left = (next ?? choices.at(-1)).offsetLeft - endRoom(row)
  row.scrollTo({ left: Math.max(left, row.scrollLeft + LEAST_STEP_PX) })
}

// The same to the left.
export function showMoreLeft(row) {
  const start = row.scrollLeft + endRoom(row)
  const choices = [...row.querySelectorAll('label')]
  const next = choices.findLast((choice) => choice.offsetLeft < start) ?? choices[0]
  const left = next.offsetLeft + next.offsetWidth + endRoom(row) - row.clientWidth
  row.scrollTo({ left: Math.min(left, row.scrollLeft - LEAST_STEP_PX) })
}
