// The one-time sort of the dinner chores from before there were kinds
// (scripts/sortDishes.js): no log and no point may change.

const { Task, TaskOption, TaskCompletion } = require('../models')
const { DINNER_KINDS } = require('../data/dinnerKinds')
const { sortOldDinners } = require('../services/oldDinners')
const { newUser, newMemberOf, as, complete } = require('./helpers')

// A dinner chore as the API made it before kinds: a flat list, and each dish with a copy
// of the points. 2 points at medium priority (x2). dishes: [label, points, isActive].
async function oldDinner(owner, dishes, fields = {}) {
  const task = await Task.create({
    name: 'Make dinner',
    basePoints: 2,
    priority: 'medium',
    hasOptions: true,
    membersAddOptions: true,
    groupId: owner.groupId,
    createdByUserId: owner.id,
    ...fields,
  })
  const options = {}
  for (const [label, points, isActive = true] of dishes) {
    options[label] = await TaskOption.create({ taskId: task.id, label, points, isActive })
  }
  return { task, options }
}

// What a household sees of its past: every log with its dish and points, and the totals.
async function historyOf(user, task) {
  const [completions, points, stats, chore] = await Promise.all([
    as(user).get('/api/completions'),
    as(user).get('/api/group/points?period=all'),
    as(user).get('/api/stats?period=all'),
    as(user).get(`/api/stats/chores/${task.id}?period=all`),
  ])
  return {
    logs: completions.body.completions.map((log) => ({
      id: log.id,
      dish: log.option?.label ?? null,
      quantity: log.quantity,
      points: log.pointsEarned,
      by: log.user.id,
      at: log.completedAt,
    })),
    totals: points.body.members.map(({ id, points: total }) => ({ id, total })),
    counts: stats.body.chores.map(({ name, times }) => ({ name, times })),
    times: chore.body.times,
  }
}

async function listOf(user, task) {
  const tasks = (await as(user).get('/api/tasks')).body.tasks
  return tasks.find((item) => item.id === task.id).options
}

// "Tacos and wraps: Tacos, Taco wraps" for each kind with dishes.
function dishesByKind(options) {
  const byKind = {}
  for (const dish of options.filter((option) => option.parentId !== null)) {
    const kind = options.find((option) => option.id === dish.parentId)
    byKind[kind.label] = [...(byKind[kind.label] ?? []), dish.label]
  }
  return byKind
}

async function householdWithOldDinner() {
  const owner = await newUser('Mia')
  const member = await newMemberOf(owner, 'Leo')
  const { task, options } = await oldDinner(owner, [
    ['Pasta bolognese', 2],
    ['Tacos', 2],
    ['Taco wraps', 2],
    ['Lobster', 9], // points of its own
    ['Pizza', 3], // the name of a kind, with points of its own
    ['Frozen pizza', 2],
    ['Fiskesuppe', 2, false], // removed from the list, with logs
    ['fish', 2, false], // the name of a kind, removed
  ])
  // The logs of the removed ones are from when they were on the list.
  const logs = [
    [owner, 'Pasta bolognese', 1],
    [owner, 'Tacos', 3],
    [member, 'Tacos', 1],
    [member, 'Lobster', 2],
    [owner, 'Pizza', 1],
    [member, 'Frozen pizza', 1],
    [member, 'Fiskesuppe', 2],
    [owner, 'fish', 1],
  ]
  for (const [index, [user, label, quantity]] of logs.entries()) {
    await TaskCompletion.create({
      taskId: task.id,
      userId: user.id,
      selectedOptionId: options[label].id,
      quantity,
      completedAt: new Date(Date.UTC(2026, 10, 1 + index)),
    })
  }
  await complete(owner, task, { quantity: 2, completedAt: '2026-11-20T18:00:00Z' })
  return { owner, member, task, options }
}

test('every log keeps its dish and its points, also after a second run', async () => {
  const { owner, task } = await householdWithOldDinner()
  const before = await historyOf(owner, task)

  const first = await sortOldDinners(owner.groupId, { save: true })
  const after = await historyOf(owner, task)
  const list = await listOf(owner, task)
  const second = await sortOldDinners(owner.groupId, { save: true })

  // Mia: pasta 4, tacos 12, pizza 6, fish 4, no dish 8. Leo: tacos 4, lobster 36,
  // frozen pizza 4, fish soup 8.
  expect(before.totals.map(({ total }) => total)).toEqual([52, 34])
  expect(before.logs).toHaveLength(9)
  expect(after).toEqual(before)
  expect(first).toHaveLength(1)
  expect(second).toEqual([])
  expect(await listOf(owner, task)).toEqual(list)
  expect(await historyOf(owner, task)).toEqual(before)
})

test('each dish goes under its kind, and a dish with the name of a kind becomes it', async () => {
  const { owner, task, options } = await householdWithOldDinner()

  await sortOldDinners(owner.groupId, { save: true })
  const list = await listOf(owner, task)
  const kinds = list.filter((option) => option.parentId === null)

  expect(dishesByKind(list)).toEqual({
    Pasta: ['Pasta bolognese'],
    'Tacos and wraps': ['Tacos', 'Taco wraps'],
    Other: ['Lobster'],
    Pizza: ['Frozen pizza'],
    'Soup and noodles': ['Fiskesuppe'],
  })
  expect(kinds.map((kind) => kind.kindKey).sort()).toEqual(
    DINNER_KINDS.map((kind) => kind.key).sort(),
  )
  expect(kinds.find((kind) => kind.kindKey === 'pizza').id).toBe(options.Pizza.id)
  expect(kinds.find((kind) => kind.kindKey === 'fish')).toMatchObject({
    id: options.fish.id,
    isActive: true,
  })
  expect(list.find((option) => option.label === 'Fiskesuppe').isActive).toBe(false)
})

test('a dish worth the same as the chore follows it from now on, the others keep their own', async () => {
  const { owner, task } = await householdWithOldDinner()
  await sortOldDinners(owner.groupId, { save: true })

  await as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 5 })
  const list = await listOf(owner, task)
  const pointsOf = (label) => list.find((option) => option.label === label).points

  expect(['Pasta bolognese', 'Tacos', 'Rice'].map(pointsOf)).toEqual([5, 5, 5])
  // Pizza has its own points, so the frozen one under it keeps the 2 it had.
  expect(['Lobster', 'Pizza', 'Frozen pizza'].map(pointsOf)).toEqual([9, 3, 2])
})

test('without save it says where each dish would go, and changes nothing', async () => {
  const { owner, task } = await householdWithOldDinner()
  const before = await listOf(owner, task)

  const [{ chore, moves }] = await sortOldDinners(owner.groupId, { save: false })

  expect(chore).toBe('Make dinner')
  expect(moves).toContainEqual({ label: 'Taco wraps', kind: 'Tacos and wraps' })
  expect(await listOf(owner, task)).toEqual(before)
})

test('another household, another chore and a fixed list stay as they are', async () => {
  const owner = await newUser('Mia')
  const other = await newUser('Sam')
  const lunch = await oldDinner(owner, [['Tacos', 2]], { name: 'Make lunch' })
  const fixed = await oldDinner(owner, [['Tacos', 2]], { membersAddOptions: false })
  const theirs = await oldDinner(other, [['Tacos', 2]])
  const before = await Promise.all([
    listOf(owner, lunch.task),
    listOf(owner, fixed.task),
    listOf(other, theirs.task),
  ])

  const sorted = await sortOldDinners(owner.groupId, { save: true })

  expect(sorted).toEqual([])
  expect(
    await Promise.all([
      listOf(owner, lunch.task),
      listOf(owner, fixed.task),
      listOf(other, theirs.task),
    ]),
  ).toEqual(before)
})
