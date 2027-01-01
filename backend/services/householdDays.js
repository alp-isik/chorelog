// The day or the month of a log in the household's time zone, as a part of a SQL query, so
// MySQL can group years of logs by it (countTimes.js).
//
// The problem: a log at 22:30 UTC on 1 July is at 00:30 on 2 July in Oslo. MySQL stores UTC, and
// knows time zones by name only when its time zone tables are loaded.
//
// The way around it: Luxon finds when the clocks of the zone changed since the first log, and the
// query adds the right minutes to each log. Oslo is 60 minutes ahead of UTC in the winter and 120
// in the summer. For a household there with its first log in February 2026:
//   DATE_FORMAT(
//     DATE_ADD(completedAt, INTERVAL
//       CASE
//         WHEN completedAt < '2026-03-29 01:00:00' THEN 60     (winter)
//         WHEN completedAt < '2026-10-25 01:00:00' THEN 120    (summer)
//         ELSE 60                                              (winter again, up to now)
//       END MINUTE),
//     '%Y-%m-%d')
// The log of 1 July gets 120 minutes: '2026-07-01 22:30' becomes '2026-07-02 00:30', and its day
// is '2026-07-02'.

const { fn, col, literal } = require('sequelize')
const { IANAZone } = require('luxon')
const { Task, TaskCompletion } = require('../models')

const COLUMN = '`TaskCompletion`.`completedAt`'
const FORMATS = { day: '%Y-%m-%d', month: '%Y-%m' }

const MINUTE = 60 * 1000
// The offset of the zone is looked up every 6 days: day by day was slow for a log of years ago.
// Two changes within one step would be missed. Since 2000, the first year a log can have, the
// two closest were 7 days apart, less an hour (a part of Brazil in October 2000).
const STEP = 6 * 24 * 60 * MINUTE

// The minute in which the offset changes, between two moments with a different offset. Cuts the
// time between them in half, and keeps the half with the change, until one minute is left.
function findChange(zone, before, after) {
  const oldOffset = zone.offset(before)
  let low = before
  let high = after
  while (high - low > MINUTE) {
    const middle = low + Math.floor((high - low) / MINUTE / 2) * MINUTE
    if (zone.offset(middle) === oldOffset) {
      low = middle
    } else {
      high = middle
    }
  }
  return high
}

// The clock changes of a zone from a moment up to now, oldest first:
// { changes: [{ until, offset }], offsetNow }. offset: the minutes ahead of UTC until then.
function findClockChanges(timeZone, since) {
  const zone = IANAZone.create(timeZone)
  const now = Date.now()
  const changes = []
  let moment = Math.floor(since.getTime() / MINUTE) * MINUTE
  let offset = zone.offset(moment)
  while (moment < now) {
    const next = moment + STEP
    const nextOffset = zone.offset(next)
    if (nextOffset !== offset) {
      changes.push({ until: new Date(findChange(zone, moment, next)), offset })
    }
    moment = next
    offset = nextOffset
  }
  return { changes, offsetNow: offset }
}

// "2026-03-29 01:00:00", as the database stores a moment in UTC.
function toSqlTime(moment) {
  return moment.toISOString().slice(0, 19).replace('T', ' ')
}

// Now, for a household with no logs.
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
  const { changes, offsetNow } = findClockChanges(timeZone, await firstLogTime(groupId))
  const steps = changes.map(
    ({ until, offset }) => `WHEN ${COLUMN} < '${toSqlTime(until)}' THEN ${offset}`,
  )
  const minutes = steps.length > 0 ? `CASE ${steps.join(' ')} ELSE ${offsetNow} END` : offsetNow
  const localTime = `DATE_ADD(${COLUMN}, INTERVAL ${minutes} MINUTE)`
  return [literal(`DATE_FORMAT(${localTime}, '${FORMATS[part]}')`), part]
}

module.exports = { firstLogTime, householdDay }
