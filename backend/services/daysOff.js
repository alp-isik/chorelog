// The days off that people mark for themselves: the list of a household, and the changes. A day is
// a text like "2026-12-30", in the household's time zone.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { sequelize, DayOff, User } = require('../models')
const AppError = require('../utils/AppError')
const { parseId } = require('../utils/wholeNumber')
const { dayNumber } = require('./countDaysOff')
const { lockOwnHousehold, lockActor } = require('./householdLocks')
const { isDateText } = require('./period')

const YEARS_AHEAD = 1
// Each entry of everyone is read for the points, the streaks and the chart.
const MAX_DAYS = 366
const MAX_ENTRIES = 200

function toResponse({ id, userId, firstDay, lastDay }) {
  return { id, userId, from: firstDay, to: lastDay }
}

// Of the people who are in the household now, the newest days first.
async function listDaysOff(householdId) {
  const members = await User.findAll({ where: { householdId, isActive: true }, attributes: ['id'] })
  const entries = await DayOff.findAll({
    where: { householdId, userId: members.map((member) => member.id) },
    order: [
      ['firstDay', 'DESC'],
      ['id', 'DESC'],
    ],
  })
  return entries.map(toResponse)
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

// Runs change(household, transaction) under the lock of the household, so two changes at once can't
// save the same day twice.
function changeOwnDays(currentUser, change) {
  return sequelize.transaction(async (transaction) => {
    const household = await lockOwnHousehold(currentUser, transaction)
    await lockActor(currentUser, household.id, transaction, transaction.LOCK.SHARE)
    return change(household, transaction)
  })
}

// A second try with the same days gives the entry of the first: { isNew: false, dayOff }.
async function addDaysOff(currentUser, { from, to }) {
  return changeOwnDays(currentUser, async (household, transaction) => {
    checkDays(from, to, household.timeZone)
    const mine = { userId: currentUser.id, householdId: household.id }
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

async function findOwn(currentUser, id, householdId, transaction) {
  const entry = await DayOff.findOne({
    where: { id: parseId(id), userId: currentUser.id, householdId },
    transaction,
  })
  if (!entry) {
    throw new AppError(404, 'These days off are not there any more.')
  }
  return entry
}

async function changeDaysOff(currentUser, id, { from, to }) {
  return changeOwnDays(currentUser, async (household, transaction) => {
    const entry = await findOwn(currentUser, id, household.id, transaction)
    const firstDay = from === undefined ? entry.firstDay : from
    const lastDay = to === undefined ? entry.lastDay : to
    checkDays(firstDay, lastDay, household.timeZone)

    const others = { userId: currentUser.id, householdId: household.id, id: { [Op.ne]: entry.id } }
    refuseOverlap(await findOverlap(others, firstDay, lastDay, transaction))
    await entry.update({ firstDay, lastDay }, { transaction })
    return toResponse(entry)
  })
}

async function removeDaysOff(currentUser, id) {
  await changeOwnDays(currentUser, async (household, transaction) => {
    const entry = await findOwn(currentUser, id, household.id, transaction)
    await entry.destroy({ transaction })
  })
}

module.exports = { listDaysOff, addDaysOff, changeDaysOff, removeDaysOff }
