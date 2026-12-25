// Reading the logs: the shape that the API sends, the list of the last days,
// and the pages of a household, a person or a chore.

const { Op } = require('sequelize')
const { Task, TaskCompletion, User } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { toWholeNumber, parseId } = require('../utils/wholeNumber')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { householdDay } = require('./householdDays')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { optionWithKind, withPoints } = require('./points')
const { findInGroup } = require('./task')

const DAY_MS = 24 * 60 * 60 * 1000
const PAGE_SIZE = 30

// A completion as the API sends it: with its points and who logged it.
function toResponse(completion) {
  const json = withPoints(completion)
  json.user = { id: json.user.id, username: shownName(json.user) }
  return json
}

// Every completion is returned with its task, chosen option and who
// logged it. The groupId filter keeps other groups' completions out.
// isActive is read only for toResponse, which does not send it.
function completionIncludes(groupId) {
  return [
    { model: Task, as: 'task', where: { groupId } },
    optionWithKind,
    { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
  ]
}

// days: the logs typed in during the last that many days, counted from now. By createdAt, so a
// chore logged late still shows and can still be undone. Not sent: only the newest ones, as many
// as on a page.
async function listForGroup(groupId, days) {
  const where = {}
  const limit = days === undefined ? PAGE_SIZE : undefined
  if (days !== undefined) {
    const dayCount = toWholeNumber(days)
    if (dayCount === null || dayCount < 1 || dayCount > 366) {
      throw new AppError(400, 'days must be a whole number from 1 to 366.')
    }
    where.createdAt = { [Op.gte]: new Date(Date.now() - dayCount * DAY_MS) }
  }

  const completions = await TaskCompletion.findAll({
    where,
    include: completionIncludes(groupId),
    order: [['completedAt', 'DESC']],
    limit,
  })

  return completions.map(toResponse)
}

// The time and the id of a log, like "2026-12-18T10:30:00.000Z_57".
const LOG_PLACE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)_(\d+)$/

function placeOf(completion) {
  return `${completion.completedAt.toISOString()}_${completion.id}`
}

// The where for the logs after a place in the list: older, or logged for
// the same time with a lower id. Not sent: from the start of the list.
function afterPlace(place) {
  if (place === undefined) {
    return {}
  }
  const [, time, id] = LOG_PLACE.exec(typeof place === 'string' ? place : '') ?? []
  const completedAt = new Date(time)
  if (isNaN(completedAt)) {
    throw new AppError(400, 'after must be the next value of the page before.')
  }
  return {
    [Op.or]: [
      { completedAt: { [Op.lt]: completedAt } },
      { completedAt, id: { [Op.lt]: parseId(id) } },
    ],
  }
}

// The where for the logs of a period, with the same words as the points and the stats. Without
// a period: the days from from to to, or all logs.
async function inPeriod(groupId, { period, from, to }) {
  const hasDays = from !== undefined || to !== undefined
  const asked = period ?? (hasDays ? 'range' : 'all')
  checkPeriod(asked, from, to)
  if (asked === 'all') {
    return {}
  }
  const { timeZone } = await findGroup(groupId, { attributes: ['timeZone'] })
  return completedAtWhere(readPeriod(asked, from, to, timeZone))
}

// One page of the logs that match, newest first. next is the place of its
// last log: send it as after for the next page, null on the last page. A
// place, not a page number: a new log in between moves nothing, so no log
// shows twice or goes missing.
async function listPage(groupId, where, after) {
  const completions = await TaskCompletion.findAll({
    where: { ...where, ...afterPlace(after) },
    include: completionIncludes(groupId),
    order: [
      ['completedAt', 'DESC'],
      ['id', 'DESC'],
    ],
    // One more than a page, to see if there is a next one.
    limit: PAGE_SIZE + 1,
  })
  const page = completions.slice(0, PAGE_SIZE)
  return {
    completions: page.map(toResponse),
    next: completions.length > PAGE_SIZE ? placeOf(page.at(-1)) : null,
  }
}

// The household's logs, or with userId only those of one person. query: { userId, after,
// period, from, to }.
async function pageForGroup(groupId, query) {
  const ofPerson = query.userId === undefined ? {} : { userId: parseId(query.userId) }
  return listPage(groupId, { ...ofPerson, ...(await inPeriod(groupId, query)) }, query.after)
}

// The months that have logs, newest first, for the pick on Stats: ["2026-12", "2026-11"].
async function monthsWithLogs(groupId) {
  const { timeZone } = await findGroup(groupId, { attributes: ['timeZone'] })
  const rows = await countTimes(groupId, {}, [await householdDay(groupId, timeZone, 'month')])
  return rows.map((row) => row.month).sort((a, b) => b.localeCompare(a))
}

// The logs of one chore, also of an archived one. query: { after, period, from, to }.
async function pageForTask(groupId, taskId, query) {
  const days = await inPeriod(groupId, query)
  const task = await findInGroup(taskId, groupId, { attributes: ['id'] })
  return listPage(groupId, { taskId: task.id, ...days }, query.after)
}

module.exports = {
  completionIncludes,
  toResponse,
  listForGroup,
  pageForGroup,
  pageForTask,
  monthsWithLogs,
}
