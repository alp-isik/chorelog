// The formula for the points of a log, and the most times one log can count. The app has its
// own copy, to show the points before the log. No imports here, so a test in the frontend can
// compare the two (frontend/src/chores/chorePoints.test.js).

const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }
// More than that: log it again.
const MAX_QUANTITY = 10

// basePoints: of the picked option, or of the chore when nothing was picked. In a room, they are the
// points of one room. A log with no rooms counts once.
function logPoints(basePoints, priority, quantity, roomCount = 0) {
  return basePoints * PRIORITY_MULTIPLIERS[priority] * quantity * Math.max(1, roomCount)
}

module.exports = { PRIORITY_MULTIPLIERS, MAX_QUANTITY, logPoints }
