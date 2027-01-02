// Who is ahead: the points of each person in a period, and the chores that gave a person the
// most. What one log is worth is in points.js.

const { Category, Task, TaskOption, User } = require('../models')
const AppError = require('../utils/AppError')
const { NOT_IN_HOUSEHOLD } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { countTimes, ROOM_COUNT } = require('./countTimes')
const { countInPeriod, pastDaysOff } = require('./countDaysOff')
const { findGroup } = require('./findGroup')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { calculatePoints, withParents } = require('./points')
const { placeOf, sharingNameInGroup } = require('./sharedNames')

const TOP_CHORES = 3

// The points of the logs that match, per chore and per key: [{ ...the keys, task, times,
// points }]. keys: as in countTimes. MySQL adds up the amounts of each chore, option
// and number of rooms, and calculatePoints turns each sum into points.
async function countPoints(groupId, where, keys) {
  const rows = await countTimes(groupId, where, [...keys, 'taskId', 'selectedOptionId', ROOM_COUNT])
  const tasks = await Task.findAll({
    where: { groupId, id: [...new Set(rows.map((row) => row.taskId))] },
    include: [
      { model: TaskOption, as: 'options' },
      { model: Category, as: 'category', attributes: ['name'] },
    ],
  })
  const chores = new Map()
  for (const task of tasks.map((found) => found.toJSON())) {
    const options = new Map(withParents(task.options).map((option) => [option.id, option]))
    chores.set(task.id, { task, options })
  }

  // A chore that was deleted between the two queries took its logs along.
  return rows
    .filter((row) => chores.has(row.taskId))
    .map(({ taskId, selectedOptionId, roomCount, ...row }) => {
      const { task, options } = chores.get(taskId)
      const option = options.get(selectedOptionId) ?? null
      return { ...row, task, points: calculatePoints(task, option, row.times, roomCount) }
    })
}

// Points per current member, with their role, color and days off, in one of the periods of period.js.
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
  const memberIds = members.map((member) => member.id)
  const where = { userId: memberIds, ...completedAtWhere(range) }
  const [rows, daysOffOf] = await Promise.all([
    countPoints(groupId, where, ['userId']),
    pastDaysOff(groupId, memberIds, group.timeZone),
  ])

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
    daysOff: countInPeriod(daysOffOf.get(member.id), range, group.timeZone),
  }))
  // Highest first. Equal points by name, so a tie keeps a fixed order.
  totals.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))

  return { period, ...range, timeZone: group.timeZone, members: totals }
}

// The 3 chores that gave a member the most points in a period:
// [{ id, name, times, points }], each with its place (placeOf). Archived ones count too, chores for 0 points do not.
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
  const [rows, sharing] = await Promise.all([
    countPoints(groupId, { userId: member.id, ...completedAtWhere(range) }, []),
    sharingNameInGroup(groupId),
  ])

  const chores = new Map()
  for (const { task, times, points } of rows) {
    const chore = chores.get(task.id) ?? {
      id: task.id,
      name: task.name,
      ...placeOf(task, sharing),
      times: 0,
      points: 0,
    }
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

module.exports = { countPoints, pointsPerMember, topChores }
