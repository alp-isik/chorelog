// Who had the most points in each month that is over, in the household's time zone. A tie
// has more than one winner. The points are the ones the logs are worth now, as everywhere.

const { Op } = require('sequelize')
const { User } = require('../models')
const { shownPerson } = require('../utils/shownPerson')
const { findHousehold } = require('./findHousehold')
const { householdDay } = require('./householdDays')
const { readPeriod } = require('./period')
const { countPoints } = require('./scoreboard')

// The people with the most points in a month: { month, points, winners: [user id] }.
// pointsOfPeople: Map(user id -> points).
function bestOf(month, pointsOfPeople) {
  const points = Math.max(...pointsOfPeople.values())
  const winners = [...pointsOfPeople.keys()].filter((id) => pointsOfPeople.get(id) === points)
  return { month, points, winners }
}

// The newest month first. A month in which nobody got points has no winner and is left out.
// Someone who left the household still counts.
async function winnersPerMonth(householdId) {
  const { timeZone } = await findHousehold(householdId)
  const thisMonth = readPeriod('month', null, null, timeZone)
  const rows = await countPoints(householdId, { doneAt: { [Op.lt]: thisMonth.since } }, [
    'userId',
    await householdDay(householdId, timeZone, 'month'),
  ])

  const months = new Map()
  for (const { month, userId, points } of rows) {
    const people = months.get(month) ?? new Map()
    people.set(userId, (people.get(userId) ?? 0) + points)
    months.set(month, people)
  }
  const results = [...months]
    .map(([month, people]) => bestOf(month, people))
    .filter((result) => result.points > 0)
    .sort((a, b) => b.month.localeCompare(a.month))

  const users = await User.findAll({
    where: { id: [...new Set(results.flatMap((result) => result.winners))] },
    attributes: ['id', 'username', 'color', 'isActive', 'householdId'],
  })
  const people = users
    .map((user) => shownPerson(user, householdId))
    .sort((a, b) => a.username.localeCompare(b.username))

  return {
    timeZone,
    months: results.map((result) => ({
      ...result,
      winners: people.filter((person) => result.winners.includes(person.id)),
    })),
  }
}

module.exports = { winnersPerMonth }
