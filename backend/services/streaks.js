// The streak of each person in the household: the days in a row with a log. The only place
// with this rule. A day is a day in the household's time zone. It is worked out from the
// logs on each read, so a removed log takes its day back.

const { DateTime } = require('luxon')
const { User } = require('../models')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { householdDay } = require('./householdDays')

const LAST_DAYS = 7

// Days are texts like "2026-12-08".
function dayBefore(day) {
  return DateTime.fromISO(day, { zone: 'utc' }).minus({ days: 1 }).toISODate()
}

// The days in a row up to today. Today without a log does not break the streak: it counts
// from yesterday until the day is over. days: a Set.
function streakUpTo(today, days) {
  let day = days.has(today) ? today : dayBefore(today)
  let count = 0
  while (days.has(day)) {
    count += 1
    day = dayBefore(day)
  }
  return count
}

// The most days in a row there ever were.
function longestStreak(days) {
  let longest = 0
  let count = 0
  let last = null
  // The texts sort like their dates.
  for (const day of [...days].sort()) {
    count = dayBefore(day) === last ? count + 1 : 1
    longest = Math.max(longest, count)
    last = day
  }
  return longest
}

// The last 7 days, today last: [{ day, logged }].
function lastDays(today, days) {
  const result = []
  let day = today
  for (let i = 0; i < LAST_DAYS; i += 1) {
    result.unshift({ day, logged: days.has(day) })
    day = dayBefore(day)
  }
  return result
}

// Only the logs in this household count, so a new household is a fresh start.
async function streaksPerMember(groupId) {
  const [group, members] = await Promise.all([
    findGroup(groupId),
    User.findAll({
      where: { groupId, isActive: true },
      attributes: ['id'],
      order: [['id', 'ASC']],
    }),
  ])
  const { timeZone } = group
  const rows = await countTimes(groupId, { userId: members.map((member) => member.id) }, [
    'userId',
    await householdDay(groupId, timeZone, 'day'),
  ])
  const today = DateTime.now().setZone(timeZone).toISODate()

  return {
    timeZone,
    members: members.map(({ id }) => {
      const days = new Set(rows.filter((row) => row.userId === id).map((row) => row.day))
      return {
        id,
        streak: streakUpTo(today, days),
        longest: longestStreak(days),
        days: lastDays(today, days),
      }
    }),
  }
}

module.exports = { streaksPerMember }
