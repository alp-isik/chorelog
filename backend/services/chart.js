// The chart on History: how much each person did in each day of a week or a month, each week of a
// year, or each month of all time, with their days off. Its days are texts like "2026-12-30", in
// the household's time zone.

const { fn, col, Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Chore, Log, User } = require('../models')
const AppError = require('../utils/AppError')
const { shownPerson } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { countBetween, dayNumber, pastDaysOff, todayIn } = require('./countDaysOff')
const { findHousehold } = require('./findHousehold')
const { firstLogTime, householdDay } = require('./householdDays')
const { doneAtWhere, isDateText, readPeriod } = require('./period')
const { winnersPerMonth } = require('./winners')

// The part of the time that one point of the line stands for.
const STEPS = { week: 'day', month: 'day', year: 'week', all: 'month' }

const parse = (day) => DateTime.fromISO(day, { zone: 'utc' })

function checkChart(period, day, today) {
  if (typeof period !== 'string' || !Object.hasOwn(STEPS, period)) {
    throw new AppError(400, 'period must be week, month, year or all.')
  }
  if (day !== undefined && (!isDateText(day) || day > today)) {
    throw new AppError(400, 'day must be a date like 2026-12-01, and not after today.')
  }
}

// The first and the last day of the week, month or year with this day, or of the months from the
// first log up to now.
function daysOfPeriod(period, day, firstLogDay, today) {
  if (period === 'all') {
    return {
      from: parse(firstLogDay).startOf('month').toISODate(),
      to: parse(today).endOf('month').toISODate(),
    }
  }
  return {
    from: parse(day).startOf(period).toISODate(),
    to: parse(day).endOf(period).toISODate(),
  }
}

// [{ from, to, days }]. The weeks are cut at the ends of the year. days: those up to today.
function makeBuckets(from, to, step, today) {
  const buckets = []
  let first = from
  while (first <= to) {
    const end = parse(first).endOf(step).toISODate()
    const last = end < to ? end : to
    const lastPast = last < today ? last : today
    const days = parse(lastPast).diff(parse(first), 'days').days + 1
    buckets.push({ from: first, to: last, days: Math.max(0, days) })
    first = parse(last).plus({ days: 1 }).toISODate()
  }
  return buckets
}

// The day of the first log of each person in the household: Map(user id -> day).
async function firstLogDays(householdId, timeZone) {
  const rows = await Log.findAll({
    attributes: ['userId', [fn('MIN', col('Log.doneAt')), 'first']],
    include: [{ model: Chore, as: 'chore', attributes: [], where: { householdId } }],
    group: ['Log.userId'],
    raw: true,
  })
  return new Map(rows.map(({ userId, first }) => [userId, dayOf(new Date(first), timeZone)]))
}

function dayOf(moment, timeZone) {
  return DateTime.fromJSDate(moment, { zone: timeZone }).toISODate()
}

// A person can log days from before they joined, and who was here before the app kept the day has
// no joinedAt.
function joinedOn(user, isMember, firstLogDay, timeZone) {
  const joined = isMember && user.joinedAt ? dayOf(user.joinedAt, timeZone) : null
  return [joined, firstLogDay].filter(Boolean).sort()[0] ?? null
}

// The months of the period that are over, the oldest first.
async function winnersBetween(householdId, from, to) {
  const { months } = await winnersPerMonth(householdId)
  return months
    .filter(({ month }) => month >= from.slice(0, 7) && month <= to.slice(0, 7))
    .map(({ month, winners }) => ({ month, userIds: winners.map(({ id }) => id) }))
    .reverse()
}

// day: any day of the week, month or year to show. Today when it is left out.
async function chartForHousehold(householdId, period = 'week', day = undefined) {
  const { timeZone, pointsHidden } = await findHousehold(householdId)
  const today = todayIn(timeZone)
  checkChart(period, day, today)

  const firstLogDay = dayOf(await firstLogTime(householdId), timeZone)
  const step = STEPS[period]
  const { from, to } = daysOfPeriod(period, day ?? today, firstLogDay, today)
  const buckets = makeBuckets(from, to, step, today)
  const bucketOf = (text) => buckets.findIndex((bucket) => text >= bucket.from && text <= bucket.to)

  // MySQL adds up whole months for all time, so years of logs stay a few rows.
  const part = period === 'all' ? 'month' : 'day'
  const range = readPeriod('range', from, to, timeZone)
  const [rows, firstDays, winners] = await Promise.all([
    countTimes(householdId, doneAtWhere(range), [
      'userId',
      await householdDay(householdId, timeZone, part),
    ]),
    firstLogDays(householdId, timeZone),
    pointsHidden || period === 'week' ? [] : winnersBetween(householdId, from, to),
  ])

  const users = await User.findAll({
    where: {
      [Op.or]: [
        { householdId, isActive: true },
        { id: [...new Set(rows.map((row) => row.userId))] },
      ],
    },
    attributes: ['id', 'username', 'color', 'isActive', 'householdId', 'joinedAt'],
    order: [['id', 'ASC']],
  })
  const daysOffOf = await pastDaysOff(
    householdId,
    users.map((user) => user.id),
    timeZone,
  )

  const people = users.map((user) => {
    const times = buckets.map(() => 0)
    for (const row of rows.filter(({ userId }) => userId === user.id)) {
      times[bucketOf(part === 'month' ? `${row.month}-01` : row.day)] += row.times
    }
    const daysOff = buckets.map((bucket) =>
      countBetween(daysOffOf.get(user.id), dayNumber(bucket.from), dayNumber(bucket.to)),
    )
    const person = shownPerson(user, householdId)
    const joined = joinedOn(user, person.isMember, firstDays.get(user.id), timeZone)
    return { ...person, joinedOn: joined, times, daysOff }
  })

  const canMove = period !== 'all'
  return {
    period,
    from,
    to,
    today,
    timeZone,
    step,
    firstDay: firstLogDay,
    earlier: canMove && firstLogDay < from ? parse(from).minus({ days: 1 }).toISODate() : null,
    later: canMove && to < today ? parse(to).plus({ days: 1 }).toISODate() : null,
    max: Math.max(0, ...people.flatMap((person) => person.times)),
    buckets,
    people: [
      ...people.filter((person) => person.isMember),
      ...people.filter((person) => !person.isMember),
    ],
    winners,
  }
}

module.exports = { chartForHousehold }
