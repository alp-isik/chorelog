// The streak of each person in the household: the days in a row with a log. The only place
// with this rule. A day off without a log neither breaks the streak nor adds to it. A day is a
// day in the household's time zone. It is worked out from the logs on each read, so a removed
// log takes its day back.

const { User } = require('../models')
const { countTimes } = require('./countTimes')
const { countBetween, dayNumber, dayText, pastDaysOff, todayIn } = require('./countDaysOff')
const { findHousehold } = require('./findHousehold')
const { householdDay } = require('./householdDays')

const LAST_DAYS = 7

// The parts of the calendar without a gap, the oldest first: [{ last, count }], its last day and how
// many days in it have a log. A day is a number here (dayNumber). days: those with a log.
// daysOff: from pastDaysOff.
function runsOf(days, daysOff) {
  const spans = [...days.map((day) => ({ first: day, last: day, count: 1 })), ...daysOff]
  spans.sort((a, b) => a.first - b.first)
  const runs = []
  for (const { first, last, count = 0 } of spans) {
    const run = runs.at(-1)
    if (run && first <= run.last + 1) {
      run.last = Math.max(run.last, last)
      run.count += count
    } else {
      runs.push({ last, count })
    }
  }
  return runs
}

// The days in a row up to today. Today without a log does not break the streak: it counts
// from yesterday until the day is over.
function streakUpTo(today, days, daysOff) {
  const past = days.filter((day) => day <= today)
  const run = runsOf(past, daysOff).at(-1)
  return run && run.last >= today - 1 ? run.count : 0
}

// The most days in a row there ever were.
function longestStreak(days, daysOff) {
  return runsOf(days, daysOff).reduce((longest, { count }) => Math.max(longest, count), 0)
}

// The last 7 days, today last: [{ day, logged, off }], each day as a text.
function lastDays(today, days, daysOff) {
  return Array.from({ length: LAST_DAYS }, (_, index) => {
    const day = today - LAST_DAYS + 1 + index
    return {
      day: dayText(day),
      logged: days.includes(day),
      off: countBetween(daysOff, day, day) > 0,
    }
  })
}

// Only the logs in this household count, so a new household is a fresh start.
async function streaksPerMember(householdId) {
  const [household, members] = await Promise.all([
    findHousehold(householdId),
    User.findAll({
      where: { householdId, isActive: true },
      attributes: ['id'],
      order: [['id', 'ASC']],
    }),
  ])
  const { timeZone } = household
  const memberIds = members.map((member) => member.id)
  const [rows, daysOffOf] = await Promise.all([
    countTimes(householdId, { userId: memberIds }, [
      'userId',
      await householdDay(householdId, timeZone, 'day'),
    ]),
    pastDaysOff(householdId, memberIds, timeZone),
  ])
  const today = dayNumber(todayIn(timeZone))

  return {
    timeZone,
    members: members.map(({ id }) => {
      const days = rows.filter((row) => row.userId === id).map((row) => dayNumber(row.day))
      const daysOff = daysOffOf.get(id)
      return {
        id,
        streak: streakUpTo(today, days, daysOff),
        longest: longestStreak(days, daysOff),
        days: lastDays(today, days, daysOff),
      }
    }),
  }
}

module.exports = { streaksPerMember }
