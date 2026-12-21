// The points of a log, and the points of each person in a period.

const { Task, TaskOption, TaskCompletion, User, Group } = require('../models')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')

const PRIORITY_MULTIPLIERS = Task.PRIORITY_MULTIPLIERS
const POINTS_PERIODS = ['day', 'week', 'month', 'year', 'all', 'range']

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

// Points per current member, with their role and color, since the start of today,
// this week (from Monday), this month or this year, all time, or in a range of days (from and
// to, both included).
// The days start in the household's time zone, so everyone in it sees the same totals,
// wherever they are.
async function pointsPerMember(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to, POINTS_PERIODS)

  const [group, members] = await Promise.all([
    Group.findByPk(groupId),
    User.findAll({
      where: { groupId, isActive: true },
      attributes: ['id', 'username', 'role', 'color'],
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
    color: member.color,
    points: pointsByUser.get(member.id) ?? 0,
  }))
  // Highest first. Equal points by name, so a tie keeps a fixed order.
  totals.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))

  return { period, ...range, timeZone: group.timeZone, members: totals }
}

module.exports = { withPoints, pointsPerMember }
