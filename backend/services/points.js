// The points of a log, the points of each person in a period, and the chores that gave a
// person the most.

const { Task, TaskOption, User } = require('../models')
const AppError = require('../utils/AppError')
const { logPoints } = require('../utils/logPoints')
const { NOT_IN_HOUSEHOLD } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')

const TOP_CHORES = 3

// The points of an option before the priority: its own, or those of its kind, or of
// the chore. option: with its parent, when it has one.
function optionPoints(task, option) {
  if (!option.followsPoints) {
    return option.points
  }
  return option.parent ? optionPoints(task, option.parent) : task.basePoints
}

// The columns for the points of an option. points: what an admin gave it, or null or
// undefined for "the same as its kind or the chore". followed: what those are worth now.
// The same number means the same too: it is what a person sees.
function pointsFields(points, followed) {
  if (points === null || points === undefined || points === followed) {
    return { points: followed, followsPoints: true }
  }
  return { points, followsPoints: false }
}

// The option of a log, for a query that needs its points.
const optionWithKind = {
  model: TaskOption,
  as: 'option',
  include: [{ model: TaskOption, as: 'parent' }],
}

// An option as the API sends it: points is the number it is worth now.
function toOptionResponse(task, option) {
  const { parent: _parent, ...fields } = option
  return { ...fields, points: optionPoints(task, option) }
}

// options: all of a chore, as plain objects. Gives each one the kind it is under.
function withParents(options) {
  const byId = new Map(options.map((option) => [option.id, option]))
  return options.map((option) => ({ ...option, parent: byId.get(option.parentId) }))
}

// A chore as the API sends it. task: read with its options.
function toTaskResponse(task) {
  const json = task.toJSON()
  const options = withParents(json.options).map((option) => toOptionResponse(json, option))
  return { ...json, options }
}

// The points of a log, always calculated and never stored.
// option: null on a chore without options, and for a log with no pick.
function calculatePoints(task, option, quantity) {
  const base = option ? optionPoints(task, option) : task.basePoints
  return logPoints(base, task.priority, quantity)
}

function withPoints(completion) {
  const json = completion.toJSON()
  json.pointsEarned = calculatePoints(json.task, json.option, json.quantity)
  if (json.option) {
    json.option = toOptionResponse(json.task, json.option)
  }
  return json
}

// The points of the logs that match, per chore and per key: [{ ...the keys, task, times,
// points }]. keys: as in countTimes. MySQL adds up the amounts of each chore and option,
// and calculatePoints turns each sum into points.
async function countPoints(groupId, where, keys) {
  const rows = await countTimes(groupId, where, [...keys, 'taskId', 'selectedOptionId'])
  const tasks = await Task.findAll({
    where: { groupId, id: [...new Set(rows.map((row) => row.taskId))] },
    include: [{ model: TaskOption, as: 'options' }],
  })
  const chores = new Map()
  for (const task of tasks.map((found) => found.toJSON())) {
    const options = new Map(withParents(task.options).map((option) => [option.id, option]))
    chores.set(task.id, { task, options })
  }

  // A chore that was deleted between the two queries took its logs along.
  return rows
    .filter((row) => chores.has(row.taskId))
    .map(({ taskId, selectedOptionId, ...row }) => {
      const { task, options } = chores.get(taskId)
      const option = options.get(selectedOptionId) ?? null
      return { ...row, task, points: calculatePoints(task, option, row.times) }
    })
}

// Points per current member, with their role and color, since the start of today,
// this week (from Monday), this month or this year, all time, or in a range of days (from and
// to, both included).
// The days start in the household's time zone, so everyone in it sees the same totals,
// wherever they are.
async function pointsPerMember(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [group, members] = await Promise.all([
    findGroup(groupId),
    User.findAll({
      where: { groupId, isActive: true },
      attributes: ['id', 'username', 'role', 'color'],
    }),
  ])
  const range = readPeriod(period, from, to, group.timeZone)

  // Only the current members' logs, and only in the period.
  const where = { userId: members.map((member) => member.id), ...completedAtWhere(range) }
  const rows = await countPoints(groupId, where, ['userId'])

  const pointsByUser = new Map()
  for (const { userId, points } of rows) {
    pointsByUser.set(userId, (pointsByUser.get(userId) ?? 0) + points)
  }

  const totals = members.map((member) => ({
    id: member.id,
    username: member.username,
    role: member.role,
    color: member.color,
    points: pointsByUser.get(member.id) ?? 0,
  }))
  // Highest first. Equal points by name, so a tie keeps a fixed order.
  totals.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))

  return { period, ...range, timeZone: group.timeZone, members: totals }
}

// The 3 chores that gave a member the most points in a period, the same periods as above:
// chores: [{ id, name, times, points }]. Archived ones count too, chores for 0 points do not.
async function topChores(groupId, userId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [group, member] = await Promise.all([
    findGroup(groupId),
    User.findOne({ where: { id: parseId(userId), groupId, isActive: true }, attributes: ['id'] }),
  ])
  if (!member) {
    throw new AppError(404, NOT_IN_HOUSEHOLD)
  }
  const range = readPeriod(period, from, to, group.timeZone)
  const rows = await countPoints(groupId, { userId: member.id, ...completedAtWhere(range) }, [])

  const chores = new Map()
  for (const { task, times, points } of rows) {
    const chore = chores.get(task.id) ?? { id: task.id, name: task.name, times: 0, points: 0 }
    chore.times += times
    chore.points += points
    chores.set(task.id, chore)
  }
  const top = [...chores.values()]
    .filter((chore) => chore.points > 0)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, TOP_CHORES)

  return { period, ...range, timeZone: group.timeZone, chores: top }
}

module.exports = {
  optionPoints,
  pointsFields,
  optionWithKind,
  toOptionResponse,
  toTaskResponse,
  withPoints,
  countPoints,
  pointsPerMember,
  topChores,
}
