const { Op, ForeignKeyConstraintError } = require('sequelize')
const { Task, TaskOption, TaskCompletion, User, Group } = require('../models')
const AppError = require('../utils/AppError')
const { isRealDay, checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { DELETED_MEMBER } = require('../utils/deletedMember')
const { isAdminRole } = require('../utils/roles')
const { toWholeNumber, parseId } = require('../utils/wholeNumber')

const PRIORITY_MULTIPLIERS = Task.PRIORITY_MULTIPLIERS
const DAY_MS = 24 * 60 * 60 * 1000
// The most times one log can count. More than that: log it again.
const MAX_QUANTITY = 10
const CHORE_GONE = 'Someone just deleted this. Reload and try again.'

// The only place where points are calculated. They are never stored.
// option: null on a chore without options, and for a log with no pick.
function calculatePoints(task, option, quantity) {
  const base = option ? option.points : task.basePoints
  return base * PRIORITY_MULTIPLIERS[task.priority] * quantity
}

function withPoints(completion) {
  const json = completion.toJSON()
  json.pointsEarned = calculatePoints(json.task, json.option, json.quantity)
  return json
}

// A completion as the API sends it: with its points and who logged it.
// A deleted account is archived: its logs keep their points, not its name.
// The delete replaces the name in the row too, but a row archived before
// that still holds the real one, so the check stays.
// Someone who only left the household keeps their name.
function toResponse(completion) {
  const json = withPoints(completion)
  const { id, username, isActive } = json.user
  json.user = { id, username: isActive ? username : DELETED_MEMBER }
  return json
}

// Every completion is returned with its task, chosen option and who
// logged it. The groupId filter keeps other groups' completions out.
// isActive is read only for toResponse, which does not send it.
function completionIncludes(groupId) {
  return [
    { model: Task, as: 'task', where: { groupId } },
    { model: TaskOption, as: 'option' },
    { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
  ]
}

// The picked option, one of the task's own. null on a task without options.
// Where members add options, the pick is optional: null, at the task's points.
function pickOption(task, selectedOptionId) {
  if (!task.hasOptions) {
    return null
  }

  const nothingSent = selectedOptionId === undefined || selectedOptionId === null
  if (nothingSent && task.membersAddOptions) {
    return null
  }

  if (!selectedOptionId) {
    throw new AppError(400, 'Pick which one you did.')
  }

  // A number or a text like "5": a frontend <select> sends its value as text.
  const optionId = toWholeNumber(selectedOptionId)
  const option = task.options.find((opt) => opt.id === optionId)
  if (!option) {
    throw new AppError(400, 'That one is not on the list of this chore.')
  }

  if (!option.isActive) {
    throw new AppError(400, `"${option.label}" is archived. Pick another one.`)
  }

  return option
}

// A number or a text like "2", from 1 to MAX_QUANTITY.
function pickQuantity(quantity) {
  const finalQuantity = toWholeNumber(quantity ?? 1)

  if (finalQuantity === null || finalQuantity < 1 || finalQuantity > MAX_QUANTITY) {
    throw new AppError(
      400,
      `The amount must be a whole number from 1 to ${MAX_QUANTITY}. For more, log it again.`,
    )
  }

  return finalQuantity
}

// An exact moment: a date, a time and a time zone, like
// "2026-09-29T18:30:00Z" or "2026-09-29T20:30+02:00". A date alone is
// refused: the server can't know which day it is where the user is.
// Hours 00-23 and minutes and seconds 00-59: "T24:00" would move to the next day.
const ISO_MOMENT =
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/
// Older dates are typing mistakes, not chores logged late.
const EARLIEST_DATE = new Date('2000-01-01T00:00:00Z')
// A phone clock can run a little ahead of the server's, so a time of now can be a
// few seconds in the future here. A time up to this far ahead counts as now.
const CLOCK_AHEAD_MS = 2 * 60 * 1000

// Optional: set the time for a chore that is being logged late.
// Not sent means now. An empty text or false is refused below.
function pickCompletedAt(completedAt) {
  if (completedAt === undefined || completedAt === null) {
    return new Date()
  }

  // The app always sends this shape, so only other API clients see it.
  const notATime =
    'The time must be a real date and time with a time zone, like 2026-09-29T18:30:00Z.'

  // Only text: new Date(5) would be 1970, new Date([2020, 1]) would be 2020.
  if (typeof completedAt !== 'string' || !ISO_MOMENT.test(completedAt)) {
    throw new AppError(400, notATime)
  }

  const date = new Date(completedAt)
  if (isNaN(date) || !isRealDay(completedAt)) {
    throw new AppError(400, notATime)
  }

  const now = new Date()
  if (date < EARLIEST_DATE) {
    throw new AppError(400, 'The time must be from the year 2000 up to now.')
  }
  // The app sends no time for today, so this is a client whose clock runs more than 2 minutes
  // fast, or a day that has not started yet.
  if (date.getTime() > now.getTime() + CLOCK_AHEAD_MS) {
    throw new AppError(
      400,
      "That time is ahead of the server's clock. Check the clock on your device.",
    )
  }
  if (date > now) {
    return now
  }
  return date
}

// Any group member can log a completion on any active task in their group.
async function logCompletion(currentUser, taskId, input) {
  const task = await Task.findOne({
    where: { id: taskId, groupId: currentUser.groupId, isActive: true },
    include: [{ model: TaskOption, as: 'options' }],
  })

  if (!task) {
    throw new AppError(404, 'This chore is not on the list any more. Reload the page.')
  }

  const option = pickOption(task, input.selectedOptionId)

  const comment = input.comment ?? null
  if (comment !== null && typeof comment !== 'string') {
    throw new AppError(400, 'The note must be text.')
  }
  const hasComment = comment !== null && comment.trim() !== ''
  if (task.requiresComment && !hasComment) {
    throw new AppError(400, 'This chore needs a note.')
  }

  // Someone can delete the task or the option at the same moment: before
  // the write (the foreign key fails), or right after it (deleting a task
  // deletes its logs). Both mean the chore is gone.
  let completion
  try {
    completion = await TaskCompletion.create({
      taskId: task.id,
      userId: currentUser.id,
      selectedOptionId: option ? option.id : null,
      quantity: pickQuantity(input.quantity),
      comment: hasComment ? comment : null,
      completedAt: pickCompletedAt(input.completedAt),
    })
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, CHORE_GONE)
    }
    throw error
  }

  const fullCompletion = await TaskCompletion.findByPk(completion.id, {
    include: completionIncludes(currentUser.groupId),
  })
  if (!fullCompletion) {
    throw new AppError(404, CHORE_GONE)
  }

  return toResponse(fullCompletion)
}

// days (optional): only the logs typed in during the last that many days,
// counted from now. By createdAt, so a chore logged late still shows and
// can still be undone.
async function listForGroup(groupId, days) {
  const where = {}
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
  })

  return completions.map(toResponse)
}

const PAGE_SIZE = 30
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

// The household's logs, or with userId only those of one person.
async function pageForGroup(groupId, userId, after) {
  const where = userId === undefined ? {} : { userId: parseId(userId) }
  return listPage(groupId, where, after)
}

// The logs of one chore, also of an archived one.
async function pageForTask(groupId, taskId, after) {
  const task = await Task.findOne({ where: { id: taskId, groupId }, attributes: ['id'] })
  if (!task) {
    throw new AppError(404, 'Chore not found.')
  }
  return listPage(groupId, { taskId: task.id }, after)
}

const UNDO_WINDOW_MS = DAY_MS

// The person who logged it, or an admin, can undo it for 24 hours.
// It is for a misclick, not to rewrite history later. 24 hours, not
// "the same day": that needs no time zone, and a log made at 23:59 can
// still be undone.
async function deleteCompletion(currentUser, completionId) {
  const completion = await TaskCompletion.findOne({
    where: { id: completionId },
    include: [{ model: Task, as: 'task', where: { groupId: currentUser.groupId } }],
  })

  if (!completion) {
    throw new AppError(404, 'Completion not found.')
  }

  const isOwnLog = completion.userId === currentUser.id
  if (!isOwnLog && !isAdminRole(currentUser.role)) {
    throw new AppError(403, 'You can only delete your own logged completions.')
  }

  // createdAt, not completedAt: a backdated entry can still be undone
  // for 24 hours after it was typed in.
  const age = Date.now() - new Date(completion.createdAt).getTime()
  if (age > UNDO_WINDOW_MS) {
    throw new AppError(400, 'A completion can only be deleted within 24 hours after it was logged.')
  }

  await completion.destroy()
}

const POINTS_PERIODS = ['week', 'month', 'all', 'range']

// Points per current member, with their role, since the start of this week
// (from Monday), this month, all time, or in a range of days (from and to, both included).
// The days start in the household's time zone, so everyone in it sees the same totals,
// wherever they are.
async function pointsPerMember(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to, POINTS_PERIODS)

  const [group, members] = await Promise.all([
    Group.findByPk(groupId),
    User.findAll({
      where: { groupId, isActive: true },
      attributes: ['id', 'username', 'role'],
    }),
  ])
  const range = readPeriod(period, from, to, group.timeZone)

  // Only the current members' logs, and only in the period.
  // Only the task and the option are joined: they are all the points need.
  const where = { userId: members.map((member) => member.id), ...completedAtWhere(range) }
  const completions = await TaskCompletion.findAll({
    where,
    include: [
      { model: Task, as: 'task', where: { groupId } },
      { model: TaskOption, as: 'option' },
    ],
  })

  const pointsByUser = new Map()
  for (const completion of completions.map(withPoints)) {
    const sum = pointsByUser.get(completion.userId) ?? 0
    pointsByUser.set(completion.userId, sum + completion.pointsEarned)
  }

  const totals = members.map((member) => ({
    id: member.id,
    username: member.username,
    role: member.role,
    points: pointsByUser.get(member.id) ?? 0,
  }))
  // Highest first. Equal points by name, so a tie keeps a fixed order.
  totals.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))

  return { period, ...range, timeZone: group.timeZone, members: totals }
}

module.exports = {
  pointsPerMember,
  logCompletion,
  listForGroup,
  pageForGroup,
  pageForTask,
  deleteCompletion,
}
