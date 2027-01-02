// The numbers of one chore in a period: how often it was done and by whom, what was picked from its
// list, and its last days.

const { Category, TaskOption } = require('../models')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { lastTimePer } = require('./lastTimePer')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { findTaskInGroup } = require('./readTasks')
const {
  byTimesThenName,
  lastDays,
  peopleWithTimes,
  sumTimes,
  timesPerPerson,
} = require('./statsParts')

// times: dates, or undefined for what was never logged. Null when all are.
function newest(times) {
  const logged = times.filter(Boolean)
  return logged.length > 0 ? new Date(Math.max(...logged)) : null
}

// How often each option was picked and by whom, most first:
// [{ id, label, times, people, lastLoggedAt }]. lastTimes: when each was picked last, of all time.
// parentId: null for the options themselves, or a kind of dinner for the dishes under it. A kind
// counts its dishes too, was last picked when it or one of them was, and has them as names in the
// same shape:
// { label: 'Pasta', times: 5, names: [{ label: 'Carbonara', times: 2 }] }.
function optionTimes(options, rows, lastTimes, parentId = null) {
  const counts = []
  for (const { id, label } of options.filter((option) => option.parentId === parentId)) {
    const dishIds = options.filter((option) => option.parentId === id).map((dish) => dish.id)
    const ids = [id, ...dishIds]
    const optionRows = rows.filter((row) => ids.includes(row.selectedOptionId))
    if (optionRows.length === 0) {
      continue
    }

    const count = {
      id,
      label,
      times: sumTimes(optionRows),
      people: timesPerPerson(optionRows),
      lastLoggedAt: newest(ids.map((one) => lastTimes.get(one))),
    }
    const names = optionTimes(options, rows, lastTimes, id)
    if (names.length > 0) {
      count.names = names
    }
    counts.push(count)
  }
  return counts.sort(byTimesThenName((option) => option.label))
}

// One chore, also an archived one.
async function statsForTask(groupId, taskId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [group, task] = await Promise.all([
    findGroup(groupId),
    findTaskInGroup(taskId, groupId, {
      include: [
        { model: TaskOption, as: 'options' },
        { model: Category, as: 'category', attributes: ['id', 'name', 'picture'] },
      ],
    }),
  ])

  const range = readPeriod(period, from, to, group.timeZone)
  const [rows, days, lastTimes] = await Promise.all([
    countTimes(groupId, { taskId: task.id, ...completedAtWhere(range) }, [
      'selectedOptionId',
      'userId',
    ]),
    lastDays(groupId, { taskId: task.id }, group.timeZone),
    lastTimePer(groupId, { taskId: task.id }, 'selectedOptionId'),
  ])

  return {
    chore: { id: task.id, name: task.name, isActive: task.isActive, category: task.category },
    period,
    ...range,
    timeZone: group.timeZone,
    times: sumTimes(rows),
    people: await peopleWithTimes(groupId, { taskId: task.id }, rows),
    options: optionTimes(task.options, rows, lastTimes),
    days,
  }
}

module.exports = { statsForTask }
