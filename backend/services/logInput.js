// Reads what a person sends with a log: the pick from the list, the note, the amount, the rooms and
// the time, and the new day of a log. Each part has its own function, which checks it and returns it
// as the log saves it.

const { DateTime } = require('luxon')
const { ROOM_KINDS, isInWholeHome } = require('../data/roomKinds')
const AppError = require('../utils/AppError')
const { MAX_QUANTITY } = require('../utils/logPoints')
const { toWholeNumber } = require('../utils/wholeNumber')
const { isDateText, isRealDay } = require('./period')
const { roomsOfChore } = require('./rooms')

// A date, a time and a time zone, like "2026-09-29T18:30:00Z" or "2026-09-29T20:30+02:00". A
// date alone is refused: the server can't know which day it is where the user is. Hours go to
// 23: "T24:00" would move to the next day.
const ISO_MOMENT =
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/
// The app has the same number (frontend/src/logsheet/logInput.js).
const LOG_DAYS_BACK = 30
// The first log a script can make.
const EARLIEST_DATE = new Date('2000-01-01T00:00:00Z')
// The clock of a phone can run a little ahead of the server's.
const CLOCK_AHEAD_MS = 2 * 60 * 1000

function isSent(value) {
  return value !== undefined && value !== null
}

// The id of the picked option, or null for a log without a pick. Only a list that an admin
// made fixed needs one.
function readOptionId(task, selectedOptionId) {
  const needsPick = task.hasOptions && !task.membersAddOptions
  if (!isSent(selectedOptionId) && !needsPick) {
    return null
  }
  if (!selectedOptionId) {
    throw new AppError(400, 'Pick which one you did.')
  }

  const optionId = toWholeNumber(selectedOptionId)
  const option = task.options.find((opt) => opt.id === optionId)
  if (!option) {
    throw new AppError(400, 'That one is not on the list of this chore.')
  }
  // A phone with an old list can still send a name that is gone.
  if (!option.isActive) {
    throw new AppError(400, `"${option.label}" is archived. Pick another one.`)
  }
  return option.id
}

// The note, or null for none. A blank one counts as none.
function readComment(task, comment) {
  if (isSent(comment) && typeof comment !== 'string') {
    throw new AppError(400, 'The note must be text.')
  }

  const hasText = isSent(comment) && comment.trim() !== ''
  if (!hasText && task.requiresComment) {
    throw new AppError(400, 'This chore needs a note.')
  }
  return hasText ? comment : null
}

function readQuantity(sentQuantity) {
  const quantity = toWholeNumber(sentQuantity ?? 1)
  if (quantity === null || quantity < 1 || quantity > MAX_QUANTITY) {
    throw new AppError(
      400,
      `The amount must be a whole number from 1 to ${MAX_QUANTITY}. For more, log it again.`,
    )
  }
  return quantity
}

// What a log says about its rooms does not fit the home of now. 409 and not 400: the home or the
// chore can have changed since the tap, and the app then keeps the log for another pick.
function otherHome(text) {
  return new AppError(409, text)
}

// The rooms of a log with no pick: the whole home, the only room of its kind, or its one room.
function defaultRooms(task, rooms) {
  if (task.roomScope === 'home') {
    return rooms.filter(isInWholeHome)
  }
  const matching = roomsOfChore(task, rooms)
  if (matching.length > 1) {
    throw otherHome(`Which ${ROOM_KINDS[task.roomKind]}? Pick one.`)
  }
  return matching
}

// The ids of the rooms that a log counts for. rooms: those of the home, or none for a chore that is
// not done in a room.
function readRoomIds(task, roomIds, rooms) {
  if (isSent(roomIds) && !Array.isArray(roomIds)) {
    throw new AppError(400, 'roomIds must be a list of ids.')
  }
  if (!isSent(roomIds) || roomIds.length === 0) {
    return defaultRooms(task, rooms).map((room) => room.id)
  }
  if (task.roomScope === 'none') {
    throw otherHome('This chore is not done in a room.')
  }

  const ids = [...new Set(roomIds.map(toWholeNumber))]
  const picked = rooms.filter((room) => ids.includes(room.id))
  // A phone with an old list can still send a room that is gone.
  if (picked.length < ids.length) {
    throw otherHome('That room is not in this home any more.')
  }
  const fitting = roomsOfChore(task, rooms)
  const other = picked.find((room) => !fitting.includes(room))
  if (other) {
    throw otherHome(`This chore is not done in "${other.name}".`)
  }
  return ids
}

// The time that was picked for a late log.
function readPickedTime(completedAt) {
  // Only text: new Date(5) would be 1970, new Date([2020, 1]) would be 2020.
  const isMoment = typeof completedAt === 'string' && ISO_MOMENT.test(completedAt)
  if (!isMoment || !isRealDay(completedAt)) {
    // The app always sends this shape, so only other API clients see it.
    throw new AppError(
      400,
      'The time must be a real date and time with a time zone, like 2026-09-29T18:30:00Z.',
    )
  }
  return new Date(completedAt)
}

// The time of the tap, for a log of now. A second try says how many seconds ago the first tap
// was, not when: the clock of the phone can be wrong.
function readTapTime(secondsAgo) {
  const seconds = toWholeNumber(secondsAgo ?? 0)
  if (seconds === null || seconds < 0) {
    throw new AppError(400, 'The seconds since the tap must be a whole number, 0 or more.')
  }
  // Not before 1970: a huge number would give no date at all.
  return new Date(Math.max(0, Date.now() - seconds * 1000))
}

// The start of the first day that a log can have, in the household's time zone. Only a script
// that fills a throwaway database sets OLD_LOGS=on (scripts/readmeApi.js), and the tests.
function earliestLogTime(timeZone) {
  if (process.env.OLD_LOGS === 'on') {
    return EARLIEST_DATE
  }
  const now = DateTime.now().setZone(timeZone)
  return now.minus({ days: LOG_DAYS_BACK }).startOf('day').toJSDate()
}

// When the chore was done: the picked time, or without one the time of the tap.
function readCompletedAt({ completedAt, secondsAgo }, timeZone) {
  const time = isSent(completedAt) ? readPickedTime(completedAt) : readTapTime(secondsAgo)
  if (time < earliestLogTime(timeZone)) {
    throw new AppError(400, `You can log a chore at most ${LOG_DAYS_BACK} days back.`)
  }

  const now = new Date()
  if (time.getTime() > now.getTime() + CLOCK_AHEAD_MS) {
    throw new AppError(
      400,
      "That time is ahead of the server's clock. Check the clock on your device.",
    )
  }
  return time > now ? now : time
}

// The time of a log that moves to another day: day, like "2026-12-29" in the household's time zone.
// On its own day it keeps its time. On the day that it was typed in, it gets the time of that. Today,
// it is now. On any other day only the day is known, and that is noon, as for a new log of an
// earlier day.
function readNewDay(completion, day, timeZone) {
  if (!isDateText(day)) {
    throw new AppError(400, 'day must be a date like 2026-12-29.')
  }
  const now = DateTime.now().setZone(timeZone)
  const dayOf = (moment) => DateTime.fromJSDate(moment, { zone: timeZone }).toISODate()
  if (day === dayOf(completion.completedAt)) {
    return completion.completedAt
  }
  if (day > now.toISODate()) {
    throw new AppError(400, 'Pick a day that is not in the future.')
  }
  const noon = DateTime.fromISO(`${day}T12:00`, { zone: timeZone }).toJSDate()
  if (noon < earliestLogTime(timeZone)) {
    throw new AppError(400, `You can log a chore at most ${LOG_DAYS_BACK} days back.`)
  }
  if (day === dayOf(completion.createdAt)) {
    return completion.createdAt
  }
  return day === now.toISODate() ? now.toJSDate() : noon
}

// The columns of a new log. task: with its options, and the time zone of its household. The
// model checks the requestId, and how long the note is.
function readLogInput(task, input) {
  return {
    selectedOptionId: readOptionId(task, input.selectedOptionId),
    comment: readComment(task, input.comment),
    quantity: readQuantity(input.quantity),
    completedAt: readCompletedAt(input, task.group.timeZone),
    requestId: input.requestId,
  }
}

// The columns that change on a log that is there already. Only what was sent changes: null takes
// the pick or the note off, and null for completedAt means now.
function readLogChanges(task, input) {
  const changes = {}
  if (input.selectedOptionId !== undefined) {
    changes.selectedOptionId = readOptionId(task, input.selectedOptionId)
  }
  if (input.comment !== undefined) {
    changes.comment = readComment(task, input.comment)
  }
  if (input.quantity !== undefined) {
    changes.quantity = readQuantity(input.quantity)
  }
  if (input.completedAt !== undefined) {
    changes.completedAt = readCompletedAt({ completedAt: input.completedAt }, task.group.timeZone)
  }
  return changes
}

module.exports = { readLogInput, readLogChanges, readNewDay, readRoomIds }
