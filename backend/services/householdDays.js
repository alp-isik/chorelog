// The day or the month of a log in the household's time zone, as a part of a SQL query, so
// MySQL can group years of logs by it. MySQL knows time zones by name only when its time
// zone tables are loaded. So Luxon finds the clock changes of the zone, and the query gets
// them as minutes to add to UTC: 60 in the winter in Oslo, 120 in the summer.
//
// The day of a log, for a household in Oslo with its first log in February 2026:
//   DATE_FORMAT(DATE_ADD(completedAt, INTERVAL CASE
//     WHEN completedAt < '2026-03-29 01:00:00' THEN 60
//     WHEN completedAt < '2026-10-25 01:00:00' THEN 120
//     ELSE 60 END MINUTE), '%Y-%m-%d')
// A log at 22:30 UTC on 1 July gets 120 minutes: it is 00:30 on 2 July there.

const { fn, col, literal } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskCompletion } = require('../models')

const COLUMN = '`TaskCompletion`.`completedAt`'
const FORMATS = { day: '%Y-%m-%d', month: '%Y-%m' }

// The first moment after `before` with another offset. Clocks change on a quarter of an hour.
function findChange(before) {
  let moment = before
  while (moment.offset === before.offset) {
    moment = moment.plus({ minutes: 15 })
  }
  return moment
}

// The clock changes of a zone from a moment up to now, oldest first: [{ until, offset }].
// offset: the minutes ahead of UTC before that change. The last one has until null.
function clockOffsets(timeZone, since) {
  const now = DateTime.now()
  const offsets = []
  let moment = DateTime.fromJSDate(since, { zone: timeZone }).startOf('hour')
  while (moment < now) {
    const nextDay = moment.plus({ days: 1 })
    if (nextDay.offset !== moment.offset) {
      offsets.push({ until: findChange(moment), offset: moment.offset })
    }
    moment = nextDay
  }
  return [...offsets, { until: null, offset: moment.offset }]
}

// "2026-03-29 01:00:00", as the database stores a moment in UTC.
function toSqlTime(moment) {
  return moment.toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
}

async function firstLogTime(groupId) {
  const row = await TaskCompletion.findOne({
    attributes: [[fn('MIN', col('TaskCompletion.completedAt')), 'first']],
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    raw: true,
  })
  return row.first === null ? new Date() : new Date(row.first)
}

// The day ("2026-12-08") or the month ("2026-12") of a log, as a key for countTimes.
// part: 'day' or 'month'.
async function householdDay(groupId, timeZone, part) {
  const offsets = clockOffsets(timeZone, await firstLogTime(groupId))
  const last = offsets.pop()
  const steps = offsets.map(
    ({ until, offset }) => `WHEN ${COLUMN} < '${toSqlTime(until)}' THEN ${offset}`,
  )
  const minutes = steps.length > 0 ? `CASE ${steps.join(' ')} ELSE ${last.offset} END` : last.offset
  const localTime = `DATE_ADD(${COLUMN}, INTERVAL ${minutes} MINUTE)`
  return [literal(`DATE_FORMAT(${localTime}, '${FORMATS[part]}')`), part]
}

module.exports = { householdDay }
