// Who is ahead: the points of each person in a period, and the chores that gave a person the
// most. What one log is worth is in points.js.

const { Category, Chore, ChoreOption, User } = require('../models')
const AppError = require('../utils/AppError')
const { NOT_IN_HOUSEHOLD } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { countTimes, ROOM_COUNT } = require('./countTimes')
const { countInPeriod, pastDaysOff } = require('./countDaysOff')
const { findHousehold } = require('./findHousehold')
const { checkPeriod, readPeriod, doneAtWhere } = require('./period')
const { calculatePoints, withParents } = require('./points')
const { placeOf, sharingNameInHousehold } = require('./sharedNames')

const TOP_CHORES = 3

// The points of the logs that match, per chore and per key: [{ ...the keys, chore, times,
// points }]. keys: as in countTimes. MySQL adds up the amounts of each chore, option
// and number of rooms, and calculatePoints turns each sum into points.
async function countPoints(householdId, where, keys) {
  const rows = await countTimes(householdId, where, [
    ...keys,
    'choreId',
    'selectedOptionId',
    ROOM_COUNT,
  ])
  const found = await Chore.findAll({
    where: { householdId, id: [...new Set(rows.map((row) => row.choreId))] },
    include: [
      { model: ChoreOption, as: 'options' },
      { model: Category, as: 'category', attributes: ['name'] },
    ],
  })
  const chores = new Map()
  for (const chore of found.map((row) => row.toJSON())) {
    const options = new Map(withParents(chore.options).map((option) => [option.id, option]))
    chores.set(chore.id, { chore, options })
  }

  // A chore that was deleted between the two queries took its logs along.
  return rows
    .filter((row) => chores.has(row.choreId))
    .map(({ choreId, selectedOptionId, roomCount, ...row }) => {
      const { chore, options } = chores.get(choreId)
      const option = options.get(selectedOptionId) ?? null
      return { ...row, chore, points: calculatePoints(chore, option, row.times, roomCount) }
    })
}

// Points per current member, with their role, color and days off, in one of the periods of period.js.
async function pointsPerMember(householdId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [household, members] = await Promise.all([
    findHousehold(householdId),
    User.findAll({
      where: { householdId, isActive: true },
      attributes: ['id', 'username', 'role', 'color'],
    }),
  ])
  const range = readPeriod(period, from, to, household.timeZone)

  // Only the current members' logs, and only in the period.
  const memberIds = members.map((member) => member.id)
  const where = { userId: memberIds, ...doneAtWhere(range) }
  const [rows, daysOffOf] = await Promise.all([
    countPoints(householdId, where, ['userId']),
    pastDaysOff(householdId, memberIds, household.timeZone),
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
    daysOff: countInPeriod(daysOffOf.get(member.id), range, household.timeZone),
  }))
  // Highest first. Equal points by name, so a tie keeps a fixed order.
  totals.sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))

  return { period, ...range, timeZone: household.timeZone, members: totals }
}

// The 3 chores that gave a member the most points in a period:
// [{ id, name, times, points }], each with its place (placeOf). Archived ones count too, chores for 0 points do not.
async function topChores(householdId, userId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [household, member] = await Promise.all([
    findHousehold(householdId),
    User.findOne({
      where: { id: parseId(userId), householdId, isActive: true },
      attributes: ['id'],
    }),
  ])
  if (!member) {
    throw new AppError(404, NOT_IN_HOUSEHOLD)
  }
  const range = readPeriod(period, from, to, household.timeZone)
  const [rows, sharing] = await Promise.all([
    countPoints(householdId, { userId: member.id, ...doneAtWhere(range) }, []),
    sharingNameInHousehold(householdId),
  ])

  const totals = new Map()
  for (const { chore, times, points } of rows) {
    const total = totals.get(chore.id) ?? {
      id: chore.id,
      name: chore.name,
      ...placeOf(chore, sharing),
      times: 0,
      points: 0,
    }
    total.times += times
    total.points += points
    totals.set(chore.id, total)
  }
  const top = [...totals.values()]
    .filter((chore) => chore.points > 0)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, TOP_CHORES)

  return { period, ...range, timeZone: household.timeZone, chores: top }
}

module.exports = { countPoints, pointsPerMember, topChores }
