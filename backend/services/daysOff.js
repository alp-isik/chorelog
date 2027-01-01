// The days off that people mark for themselves: the list of a household, and the changes. A day is
// a text like "2026-12-30", in the household's time zone.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { sequelize, DayOff, User } = require('../models')
const AppError = require('../utils/AppError')
const { parseId } = require('../utils/wholeNumber')
const { lockOwnGroup, lockActor } = require('./groupLocks')
const { isDateText } = require('./period')

const YEARS_AHEAD = 1
// Each entry of everyone is read for the points, the streaks and the chart.
const MAX_DAYS = 366
const MAX_ENTRIES = 200
const DAY_MS = 24 * 60 * 60 * 1000

function todayIn(timeZone) {
  return DateTime.now().setZone(timeZone).toISODate()
}

// The days since 1970 of a day like "2026-12-30", so the day after it is 1 more.
function dayNumber(day) {
  return Date.parse(day) / DAY_MS
}

function toResponse({ id, userId, firstDay, lastDay }) {
  return { id, userId, from: firstDay, to: lastDay }
}

// Back from a day number: "2026-12-30".
function dayText(number) {
  return new Date(number * DAY_MS).toISOString().slice(0, 10)
}

// Two days in this form sort like their dates.
function checkDays(from, to, timeZone) {
  if (!isDateText(from) || !isDateText(to)) {
    throw new AppError(400, 'Pick the first and the last day off, like 2026-12-01.')
  }
  if (from > to) {
    throw new AppError(400, 'The last day off is before the first one.')
  }
  if (dayNumber(to) - dayNumber(from) >= MAX_DAYS) {
    throw new AppError(
      400,
      `Pick at most ${MAX_DAYS} days off at a time. For more, save the rest as new days.`,
    )
  }
  if (to > DateTime.now().setZone(timeZone).plus({ years: YEARS_AHEAD }).toISODate()) {
    throw new AppError(400, 'Days off can be at most a year ahead.')
  }
}

// Another entry of the person that shares a day with these.
function findOverlap(mine, from, to, transaction) {
  return DayOff.findOne({
    where: { ...mine, firstDay: { [Op.lte]: to }, lastDay: { [Op.gte]: from } },
    order: [['firstDay', 'ASC']],
    transaction,
  })
}

function refuseOverlap(overlap) {
  if (overlap) {
    throw new AppError(409, 'You have some of these days off already. Change those days instead.')
  }
}

async function refuseTooMany(mine, transaction) {
  if ((await DayOff.count({ where: mine, transaction })) >= MAX_ENTRIES) {
    throw new AppError(
      400,
      `You have saved time off ${MAX_ENTRIES} times, and that is the most. Delete an old one first.`,
    )
  }
}

// Runs change(group, transaction) under the lock of the household, so two changes at once can't
// save the same day twice.
function changeOwnDays(currentUser, change) {
  return sequelize.transaction(async (transaction) => {
    const group = await lockOwnGroup(currentUser, transaction)
    await lockActor(currentUser, group.id, transaction, transaction.LOCK.SHARE)
    return change(group, transaction)
  })
}

async function findOwn(currentUser, id, groupId, transaction) {
  const entry = await DayOff.findOne({
    where: { id: parseId(id), userId: currentUser.id, groupId },
    transaction,
  })
  if (!entry) {
    throw new AppError(404, 'These days off are not there any more.')
  }
  return entry
}

// Of the people who are in the household now, the newest days first.
async function listDaysOff(groupId) {
  const members = await User.findAll({ where: { groupId, isActive: true }, attributes: ['id'] })
  const entries = await DayOff.findAll({
    where: { groupId, userId: members.map((member) => member.id) },
    order: [
      ['firstDay', 'DESC'],
      ['id', 'DESC'],
    ],
  })
  return entries.map(toResponse)
}

// A second try with the same days gives the entry of the first: { isNew: false, dayOff }.
async function addDaysOff(currentUser, { from, to }) {
  return changeOwnDays(currentUser, async (group, transaction) => {
    checkDays(from, to, group.timeZone)
    const mine = { userId: currentUser.id, groupId: group.id }
    const overlap = await findOverlap(mine, from, to, transaction)
    if (overlap?.firstDay === from && overlap.lastDay === to) {
      return { isNew: false, dayOff: toResponse(overlap) }
    }
    refuseOverlap(overlap)
    await refuseTooMany(mine, transaction)

    const entry = await DayOff.create({ ...mine, firstDay: from, lastDay: to }, { transaction })
    return { isNew: true, dayOff: toResponse(entry) }
  })
}

async function changeDaysOff(currentUser, id, { from, to }) {
  return changeOwnDays(currentUser, async (group, transaction) => {
    const entry = await findOwn(currentUser, id, group.id, transaction)
    const firstDay = from === undefined ? entry.firstDay : from
    const lastDay = to === undefined ? entry.lastDay : to
    checkDays(firstDay, lastDay, group.timeZone)

    const others = { userId: currentUser.id, groupId: group.id, id: { [Op.ne]: entry.id } }
    refuseOverlap(await findOverlap(others, firstDay, lastDay, transaction))
    await entry.update({ firstDay, lastDay }, { transaction })
    return toResponse(entry)
  })
}

async function removeDaysOff(currentUser, id) {
  await changeOwnDays(currentUser, async (group, transaction) => {
    const entry = await findOwn(currentUser, id, group.id, transaction)
    await entry.destroy({ transaction })
  })
}

// The days off of these people up to today: Map(user id -> [{ first, last }]), as day numbers. Not
// each day, as an old entry can be of many years. A day that is still to come can change, so it
// counts nowhere yet.
async function pastDaysOff(groupId, userIds, timeZone) {
  const today = todayIn(timeZone)
  const entries = await DayOff.findAll({
    attributes: ['userId', 'firstDay', 'lastDay'],
    where: { groupId, userId: userIds, firstDay: { [Op.lte]: today } },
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

module.exports = {
  listDaysOff,
  addDaysOff,
  changeDaysOff,
  removeDaysOff,
  pastDaysOff,
  countBetween,
  countInPeriod,
  dayNumber,
  dayText,
  todayIn,
}
