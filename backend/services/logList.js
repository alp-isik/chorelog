// Reading the logs: the shape that the API sends, the short list of the last days,
// and the pages of a household, a person or a chore.

const { Op } = require('sequelize')
const { Chore, Log, User } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { toWholeNumber, parseId } = require('../utils/wholeNumber')
const { findHousehold } = require('./findHousehold')
const { checkPeriod, readPeriod, doneAtWhere } = require('./period')
const { optionWithKind, roomsOfLog, toRoomsResponse, withPoints } = require('./points')
const { sharingNameInHousehold } = require('./sharedNames')
const { findChoreInHousehold } = require('./readChores')

const DAY_MS = 24 * 60 * 60 * 1000
const PAGE_SIZE = 30
// The app asks for 30 days once on each visit, for "Your usual".
const MAX_RECENT_DAYS = 31
// Two logs can have the same time: every late log is at noon. Of those, the one made last.
const NEWEST_FIRST = [
  ['doneAt', 'DESC'],
  ['id', 'DESC'],
]

// A log as the API sends it: with its points and who logged it. sharing: from
// sharingNameInHousehold.
function toResponse(log, sharing) {
  const json = withPoints(log)
  json.chore.sharesName = sharing.has(json.chore.id)
  json.user = { id: json.user.id, username: shownName(json.user) }
  return json
}

// What toResponse needs of a log. The householdId filter keeps the logs of other households out.
function logIncludes(householdId) {
  return [
    { model: Chore, as: 'chore', where: { householdId } },
    optionWithKind,
    roomsOfLog,
    { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
  ]
}

// The where for the logs typed in during the last days, counted from now. By createdAt, so a
// chore logged late still shows and can still be undone.
function typedInLately(days) {
  const dayCount = toWholeNumber(days)
  if (dayCount === null || dayCount < 1 || dayCount > MAX_RECENT_DAYS) {
    throw new AppError(400, `days must be a whole number from 1 to ${MAX_RECENT_DAYS}.`)
  }
  return { createdAt: { [Op.gte]: new Date(Date.now() - dayCount * DAY_MS) } }
}

// All logs of the last days, with only what the app counts for "Your usual". They have no page, so a
// full log of each would be much to send.
async function listRecent(householdId, days) {
  const logs = await Log.findAll({
    attributes: ['id', 'userId', 'quantity', 'doneAt', 'isWholeHome'],
    where: typedInLately(days),
    include: [
      { model: Chore, as: 'chore', where: { householdId }, attributes: ['id', 'name'] },
      roomsOfLog,
    ],
    order: NEWEST_FIRST,
  })
  return logs.map(({ id, userId, quantity, doneAt, isWholeHome, chore, places }) => ({
    id,
    quantity,
    doneAt,
    isWholeHome,
    chore: { id: chore.id, name: chore.name },
    user: { id: userId },
    rooms: toRoomsResponse(places),
  }))
}

// A cursor says where a page ended: the time and the id of its last log, like
// "2026-12-18T10:30:00.000Z_57".
const CURSOR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z_\d+$/

function cursorOf(log) {
  return `${log.doneAt.toISOString()}_${log.id}`
}

// The where for the logs after a cursor: older, or for the same time with a lower id.
function afterCursor(cursor) {
  if (cursor === undefined) {
    return {}
  }
  const [time, id] = typeof cursor === 'string' ? cursor.split('_') : []
  const doneAt = new Date(time)
  if (!CURSOR.test(cursor) || isNaN(doneAt)) {
    throw new AppError(400, 'after must be the next value of the page before.')
  }
  return {
    [Op.or]: [{ doneAt: { [Op.lt]: doneAt } }, { doneAt, id: { [Op.lt]: parseId(id) } }],
  }
}

// The where for the logs of a period (period.js). Without a period: a range when from or to was
// sent, else all logs.
async function inPeriod(householdId, { period, from, to }) {
  const hasDays = from !== undefined || to !== undefined
  const asked = period ?? (hasDays ? 'range' : 'all')
  checkPeriod(asked, from, to)
  if (asked === 'all') {
    return {}
  }
  const { timeZone } = await findHousehold(householdId, { attributes: ['timeZone'] })
  return doneAtWhere(readPeriod(asked, from, to, timeZone))
}

// One page of the logs that match, newest first. next: the cursor of its last log, or null on the
// last page. The app sends it back as after for the next page. A cursor, not a page number: a new
// log in between moves nothing, so no log shows twice or goes missing.
async function listPage(householdId, where, after) {
  const [logs, sharing] = await Promise.all([
    Log.findAll({
      where: { ...where, ...afterCursor(after) },
      include: logIncludes(householdId),
      order: NEWEST_FIRST,
      // One more than a page, to see if there is a next one.
      limit: PAGE_SIZE + 1,
    }),
    sharingNameInHousehold(householdId),
  ])
  const page = logs.slice(0, PAGE_SIZE)
  return {
    logs: page.map((log) => toResponse(log, sharing)),
    next: logs.length > PAGE_SIZE ? cursorOf(page.at(-1)) : null,
  }
}

// The household's logs, or with userId only those of one person. query: { userId, after,
// period, from, to }.
async function pageForHousehold(householdId, query) {
  const where = await inPeriod(householdId, query)
  if (query.userId !== undefined) {
    where.userId = parseId(query.userId)
  }
  return listPage(householdId, where, query.after)
}

// The logs of one chore, also of an archived one. query: { after, period, from, to }.
async function pageForChore(householdId, choreId, query) {
  const where = await inPeriod(householdId, query)
  const chore = await findChoreInHousehold(choreId, householdId, { attributes: ['id'] })
  return listPage(householdId, { ...where, choreId: chore.id }, query.after)
}

module.exports = {
  NEWEST_FIRST,
  logIncludes,
  toResponse,
  listRecent,
  pageForHousehold,
  pageForChore,
}
