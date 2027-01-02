// What a chore is worth, to show before it is logged. The same formula as
// the API (backend/utils/logPoints.js), and a test compares the two; after a log,
// the API's number is the one that counts.

export const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }

// A name on the list with no points of its own, and none of its kind: it gives what the chore gives.
export function followsChore(chore, option) {
  const kind = chore.options.find((other) => other.id === option.parentId)
  return option.followsPoints && (!kind || kind.followsPoints)
}

// The chore with the points of one room as its own, also for the names that follow them.
export function ofOneRoom(chore) {
  const basePoints = chore.roomPoints ?? chore.basePoints
  const options = chore.options.map((option) =>
    followsChore(chore, option) ? { ...option, points: basePoints } : option,
  )
  return { ...chore, basePoints, options }
}

// What one room gives before the priority, or the chore for a log without a room.
function basePointsOf(chore, option, roomCount) {
  if (option) {
    return option.points
  }
  return roomCount > 0 ? (chore.roomPoints ?? chore.basePoints) : chore.basePoints
}

// option: the picked one, or null for a log without a pick. roomCount: the rooms of the log, 0
// for one without a place. Each room gives the points again.
export function pointsFor(chore, option, quantity = 1, roomCount = 0) {
  const base = basePointsOf(chore, option, roomCount)
  return base * PRIORITY_MULTIPLIERS[chore.priority] * quantity * Math.max(roomCount, 1)
}

// What a log of today gave. In the list of chores it has no points and no id of its name.
export function pointsOfListedLog(chore, log) {
  const roomCount = log.rooms?.length ?? 0
  const choreForPoints = roomCount > 0 ? ofOneRoom(chore) : chore
  const option = choreForPoints.options.find(({ label }) => label === log.option?.label) ?? null
  return pointsFor(choreForPoints, option, log.quantity, roomCount)
}

// The options that can be picked for a new log. Archived ones keep their
// past logs only.
export function activeOptions(chore) {
  return chore.options.filter((option) => option.isActive)
}

// The points of each way to log the chore: one per active option, and the
// chore's own points where it can be logged without a pick.
function allPoints(chore, roomCount) {
  const choreForPoints = roomCount > 0 ? ofOneRoom(chore) : chore
  const points = activeOptions(choreForPoints).map((option) =>
    pointsFor(choreForPoints, option, 1, roomCount),
  )
  if (!chore.hasOptions || chore.membersAddOptions) {
    points.push(pointsFor(choreForPoints, null, 1, roomCount))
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

// What a log gave for one time in one room, before the priority.
function baseOfLog(log) {
  return log.basePoints ?? basePointsOf(log.chore, log.option, log.rooms?.length ?? 0)
}

// Where the points of a log come from, for the page of its chore: "9 rooms × 2 pts = +18 pts", with
// an amount of 3 "3 × 2 pts = +6 pts", or only "+2 pts". The 2 pts are with the priority in them:
// priorityText says that once, over all logs. Null for a log worth no points. log: with its chore,
// option and rooms.
export function pointsSum(log) {
  const total = earnedLabel(log.pointsEarned)
  if (!total) {
    return null
  }
  const roomCount = log.rooms?.length ?? 0
  const parts = []
  if (log.quantity > 1) {
    parts.push(log.quantity)
  }
  if (roomCount > 1) {
    parts.push(`${roomCount}\u00a0rooms`)
  }
  if (parts.length === 0) {
    return total
  }
  const each = baseOfLog(log) * PRIORITY_MULTIPLIERS[log.chore.priority]
  parts.push(pointsText(each).replace(' ', '\u00a0'))
  return `${parts.join(' × ')} = ${total}`
}

const PRIORITY_EFFECTS = {
  medium: 'Medium priority doubles the points',
  high: 'High priority triples the points',
}

// What the priority of a chore does to its points: "Medium priority doubles the points, from 2 to
// 4.", without the numbers when its logs have different ones. Null when it does nothing. logs: some
// of the logs of the chore.
export function priorityText(logs) {
  const withPoints = logs.filter((log) => log.pointsEarned > 0)
  const priority = withPoints[0]?.chore.priority
  const effect = PRIORITY_EFFECTS[priority]
  if (!effect) {
    return null
  }
  const [base, ...others] = new Set(withPoints.map(baseOfLog))
  if (others.length > 0) {
    return `${effect}.`
  }
  return `${effect}, from ${base} to ${base * PRIORITY_MULTIPLIERS[priority]}.`
}

// A chore worth no points, like the gym or a meal: it is only counted.
export function isJustCounted(chore, roomCount = 0) {
  if (allPoints(chore, roomCount).every((points) => points === 0)) {
    return true
  }
  return false
}

// "6 pts", "4–8 pts" for a chore whose options are worth different points,
// or "Just counted" for a chore worth no points. roomCount: the rooms that the log is for.
export function pointsLabel(chore, roomCount = 0) {
  if (isJustCounted(chore, roomCount)) {
    return 'Just counted'
  }
  const points = allPoints(chore, roomCount)
  const lowest = Math.min(...points)
  const highest = Math.max(...points)
  if (lowest === highest) {
    return pointsText(lowest)
  }
  return `${lowest}–${highest} pts`
}
