// What a chore is worth, to show before it is logged. The same formula as
// the API (backend/services/completion.js); after a log, the API's number
// is the one that counts.

export const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }

export function pointsFor(task, option, quantity = 1) {
  const base = task.hasOptions ? option.points : task.basePoints
  return base * PRIORITY_MULTIPLIERS[task.priority] * quantity
}

// "6 pts", or "4–8 pts" for a chore whose options are worth different points.
export function pointsLabel(task) {
  if (!task.hasOptions) {
    return `${pointsFor(task)} pts`
  }

  const points = task.options
    .filter((option) => option.isActive)
    .map((option) => pointsFor(task, option))
  const lowest = Math.min(...points)
  const highest = Math.max(...points)
  if (lowest === highest) {
    return `${lowest} pts`
  }
  return `${lowest}–${highest} pts`
}
