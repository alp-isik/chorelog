// Keeps the place in the list when edit mode goes on or off: the two lists have the same rooms in the
// same order, but not the same height. Each group of both has data-place, the id of its view.

const topOf = (element) => element.getBoundingClientRect().top

// Under this line the list is in sight: the lower edge of the row of places when it sticks.
function edgeOf(row) {
  return (parseFloat(getComputedStyle(row).top) || 0) + row.offsetHeight
}

// row: the row of places. Returns { id, top } of the group that a person looks at, or null at the top of
// the page. top: null when its heading is above the edge.
export function findSpot(row) {
  if (!row || window.scrollY === 0) {
    return null
  }
  const edge = edgeOf(row)
  const groups = [...document.querySelectorAll('[data-place]')]
  const inSight = groups.find(
    (group) => topOf(group) >= edge && topOf(group) < window.innerHeight * 0.6,
  )
  const group = inSight ?? groups.findLast((one) => topOf(one) < edge)
  return group ? { id: group.dataset.place, top: inSight ? topOf(group) : null } : null
}

export function goToSpot(spot, row) {
  const group = spot && document.querySelector(`[data-place="${spot.id}"]`)
  if (!group || !row) {
    return
  }
  const top = Math.max(spot.top ?? 0, edgeOf(row))
  window.scrollBy({ top: topOf(group) - top, behavior: 'instant' })
}
