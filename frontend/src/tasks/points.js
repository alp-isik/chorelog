// What a chore is worth, to show before it is logged. The same formula as
// the API (backend/services/completion.js); after a log, the API's number
// is the one that counts.

export const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }

export function pointsFor(task, option, quantity = 1) {
  const base = task.hasOptions ? option.points : task.basePoints
  return base * PRIORITY_MULTIPLIERS[task.priority] * quantity
}

// The options that can be picked for a new log. Archived ones keep their
// past logs only.
export function activeOptions(task) {
  return task.options.filter((option) => option.isActive)
}

// The points of each way to log the chore: one, or one per active option.
// A chore where members add options may have none yet: the first one they
// add gets the chore's basePoints.
function allPoints(task) {
  if (!task.hasOptions) {
    return [pointsFor(task)]
  }
  const options = activeOptions(task)
  if (options.length === 0) {
    return [pointsFor(task, { points: task.basePoints })]
  }
  return options.map((option) => pointsFor(task, option))
}

// "+4 pts" for a log, or null for a log worth no points: it is only counted.
export function earnedLabel(points) {
  if (points === 0) {
    return null
  }
  return `+${points}\u00a0pts`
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
    return `${lowest} pts`
  }
  return `${lowest}–${highest} pts`
}
