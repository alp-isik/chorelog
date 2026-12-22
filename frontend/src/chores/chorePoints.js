// What a chore is worth, to show before it is logged. The same formula as
// the API (backend/utils/logPoints.js), and a test compares the two; after a log,
// the API's number is the one that counts.

export const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }

// option: the picked one, or null for a log without a pick.
export function pointsFor(task, option, quantity = 1) {
  const base = option ? option.points : task.basePoints
  return base * PRIORITY_MULTIPLIERS[task.priority] * quantity
}

// The options that can be picked for a new log. Archived ones keep their
// past logs only.
export function activeOptions(task) {
  return task.options.filter((option) => option.isActive)
}

// The points of each way to log the chore: one per active option, and the
// chore's own points where it can be logged without a pick.
function allPoints(task) {
  const points = activeOptions(task).map((option) => pointsFor(task, option))
  if (!task.hasOptions || task.membersAddOptions) {
    points.push(pointsFor(task, null))
  }
  return points
}

// "4 pts", or "1 pt".
export function pointsText(points) {
  return points === 1 ? '1 pt' : `${points} pts`
}

// "+4 pts" for a log, or null for a log worth no points: it is only counted.
export function earnedLabel(points) {
  if (points === 0) {
    return null
  }
  return `+${pointsText(points).replace(' ', '\u00a0')}`
}

// A chore worth no points, like the gym or a meal: it is only counted.
export function isJustCounted(task) {
  if (allPoints(task).every((points) => points === 0)) {
    return true
  }
  return false
}

// "6 pts", "4–8 pts" for a chore whose options are worth different points,
// or "Just counted" for a chore worth no points.
export function pointsLabel(task) {
  if (isJustCounted(task)) {
    return 'Just counted'
  }
  const points = allPoints(task)
  const lowest = Math.min(...points)
  const highest = Math.max(...points)
  if (lowest === highest) {
    return pointsText(lowest)
  }
  return `${lowest}–${highest} pts`
}
