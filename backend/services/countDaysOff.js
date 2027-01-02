// The days off in the numbers: those of the past for the points, the streaks and the chart. A day is a
// text like "2026-12-30" in the household's time zone, or its number, to count with.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { DayOff } = require('../models')

const DAY_MS = 24 * 60 * 60 * 1000

function todayIn(timeZone) {
  return DateTime.now().setZone(timeZone).toISODate()
}

// The days since 1970 of a day like "2026-12-30", so the day after it is 1 more.
function dayNumber(day) {
  return Date.parse(day) / DAY_MS
}

// Back from a day number: "2026-12-30".
function dayText(number) {
  return new Date(number * DAY_MS).toISOString().slice(0, 10)
}

// The days off of these people up to today: Map(user id -> [{ first, last }]), as day numbers. Not
// each day, as an old entry can be of many years. A day that is still to come can change, so it
// counts nowhere yet.
async function pastDaysOff(householdId, userIds, timeZone) {
  const today = todayIn(timeZone)
  const entries = await DayOff.findAll({
    attributes: ['userId', 'firstDay', 'lastDay'],
    where: { householdId, userId: userIds, firstDay: { [Op.lte]: today } },
    raw: true,
  })
  const spansOf = new Map(userIds.map((id) => [id, []]))
  for (const { userId, firstDay, lastDay } of entries) {
    const last = Math.min(dayNumber(lastDay), dayNumber(today))
    spansOf.get(userId).push({ first: dayNumber(firstDay), last })
  }
  return spansOf
}

// How many days off there are from a day to a day, both counted. spans: of one person, from
// pastDaysOff. No two of them share a day.
function countBetween(spans, first, last) {
  return spans.reduce((sum, span) => {
    const days = Math.min(span.last, last) - Math.max(span.first, first) + 1
    return sum + Math.max(0, days)
  }, 0)
}

// The same in a period from readPeriod.
function countInPeriod(spans, { since, until }, timeZone) {
  const dayOf = (moment) => dayNumber(DateTime.fromJSDate(moment, { zone: timeZone }).toISODate())
  const first = since ? dayOf(since) : -Infinity
  const last = until ? dayOf(until) - 1 : Infinity
  return countBetween(spans, first, last)
}

module.exports = { todayIn, dayNumber, dayText, pastDaysOff, countBetween, countInPeriod }
