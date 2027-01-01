// The most chores and categories of a household, and the most names on its lists
// (services/choreLimits.js).
// The rows are made in the database, so the tests do not send hundreds of requests.
const { newUser, newMemberOf, as, createTask, complete } = require('./helpers')
const { Category, Task, TaskOption } = require('../models')

const LIST_FULL = 'A list can have at most 200 names.'
const HOME_FULL = 'A household can have at most 300 chores. Archive one first.'
const HOME_FULL_OF_OLD =
  'A household can have at most 2000 chores, also counting the archived ones. The owner can delete an archived one for good.'
const CATEGORIES_FULL = 'A household can have at most 100 categories. Delete one first.'
const LISTS_FULL =
  'The lists of a household can have at most 2000 names together, also counting the removed ones.'

let owner

beforeEach(async () => {
  owner = await newUser('owner')
})

function labels(count, word = 'Dish') {
  return Array.from({ length: count }, (_, index) => ({ label: `${word} ${index + 1}` }))
}

function openList(name, options = []) {
  return createTask(owner, { name, hasOptions: true, membersAddOptions: true, options })
}

function saveNames(task, count, fields = {}) {
  const rows = labels(count).map(({ label }) => ({ taskId: task.id, label, points: 1, ...fields }))
  return TaskOption.bulkCreate(rows)
}

function saveChores(count, fields = {}) {
  const chore = { name: 'Chore', basePoints: 1, groupId: owner.groupId, createdByUserId: owner.id }
  return Task.bulkCreate(Array.from({ length: count }, () => ({ ...chore, ...fields })))
}

const addName = (user, task, label) =>
  as(user).post(`/api/tasks/${task.id}/options`).send({ label })
const addChore = (fields) =>
  as(owner)
    .post('/api/tasks')
    .send({ name: 'One more', basePoints: 1, ...fields })

function expectRefused(res, text) {
  expect(res.status).toBe(400)
  expect(res.body.error).toBe(text)
}

describe('the names of one chore: at most 200', () => {
  test('a new chore can have 200, not 201', async () => {
    const list = (count) => ({ hasOptions: true, membersAddOptions: true, options: labels(count) })

    const most = await addChore(list(200))
    const tooMany = await addChore(list(201))
    // The 15 kinds of dinner are names too.
    const withKinds = await addChore({ ...list(186), withKinds: true })

    expect(most.status).toBe(201)
    expect(most.body.task.options).toHaveLength(200)
    expectRefused(tooMany, LIST_FULL)
    expectRefused(withKinds, LIST_FULL)
  })

  test('two people who add the last one at the same moment do not pass it', async () => {
    const member = await newMemberOf(owner)
    const task = await openList('Make dinner')
    await saveNames(task, 199)

    const results = await Promise.all([
      addName(owner, task, 'Soup'),
      addName(member, task, 'Stew'),
      addName(owner, task, 'Salad'),
    ])

    expect(results.map((res) => res.status).sort()).toEqual([201, 400, 400])
    expect(await TaskOption.count({ where: { taskId: task.id } })).toBe(200)
  })

  test('a removed name makes room, and comes back only when there is room', async () => {
    const task = await openList('Make dinner', [{ label: 'Tacos' }])
    const [tacos] = task.options
    await saveNames(task, 199)
    const path = `/api/tasks/${task.id}/options/${tacos.id}`
    await complete(owner, task, { selectedOptionId: tacos.id })

    expectRefused(await addName(owner, task, 'Soup'), LIST_FULL)
    await as(owner).delete(path)
    const soup = await addName(owner, task, 'Soup')
    expect(soup.status).toBe(201)

    expectRefused(await addName(owner, task, 'Tacos'), LIST_FULL)
    expectRefused(await as(owner).patch(path).send({ isActive: true }), LIST_FULL)
    // Other changes to a full list still work.
    expect((await as(owner).patch(path).send({ label: 'Fish tacos' })).status).toBe(200)

    await as(owner).delete(`/api/tasks/${task.id}/options/${soup.body.option.id}`)
    expect((await addName(owner, task, 'Fish tacos')).body.option.id).toBe(tacos.id)
  })
})

describe('the chores of a household: at most 300', () => {
  test('two at the same moment do not pass it, and another household is free to add', async () => {
    await saveChores(299)
    const neighbour = await newUser('neighbour')

    const results = await Promise.all([addChore(), addChore(), addChore()])

    expect(results.map((res) => res.status).sort()).toEqual([201, 400, 400])
    expectRefused(await addChore(), HOME_FULL)
    expect((await createTask(neighbour, { name: 'Dishes', basePoints: 1 })).id).toBeDefined()
  })

  test('archived ones do not count, and one comes back only when there is room', async () => {
    const [archived] = await saveChores(20, { isActive: false })
    const [first] = await saveChores(299)
    const bringBack = (task) => as(owner).patch(`/api/tasks/${task.id}/reactivate`)

    expect((await addChore()).status).toBe(201)
    expectRefused(await bringBack(archived), HOME_FULL)
    // Sent twice: it is back already.
    expect((await bringBack(first)).status).toBe(200)

    await as(owner).patch(`/api/tasks/${first.id}/archive`)
    expect((await bringBack(archived)).status).toBe(200)
  })

  test('with the archived ones at most 2000, and one of those can still come back', async () => {
    const [archived] = await saveChores(1999, { isActive: false })

    const last = await addChore()
    expect(last.status).toBe(201)
    expectRefused(await addChore(), HOME_FULL_OF_OLD)
    expect((await as(owner).patch(`/api/tasks/${archived.id}/reactivate`)).status).toBe(200)

    await as(owner).delete(`/api/tasks/${last.body.task.id}`)
    expect((await addChore()).status).toBe(201)
  })

  test('the last one sent again, after a lost answer, is still that one', async () => {
    await saveChores(299)
    const chore = { requestId: 'a1b2c3d4e5f60718' }

    const [first, second] = await Promise.all([addChore(chore), addChore(chore)])

    expect([first.status, second.status]).toEqual([201, 201])
    expect(second.body.task.id).toBe(first.body.task.id)
  })
})

describe('the categories of a household: at most 100', () => {
  test('two at the same moment do not pass it, and a deleted one makes room', async () => {
    const rows = labels(99, 'Room').map(({ label }) => ({ name: label, groupId: owner.groupId }))
    const [first] = await Category.bulkCreate(rows)
    const addCategory = (name) => as(owner).post('/api/categories').send({ name })

    const results = await Promise.all([addCategory('Attic'), addCategory('Cellar')])

    expect(results.map((res) => res.status).sort()).toEqual([201, 400])
    expectRefused(await addCategory('Garage'), CATEGORIES_FULL)
    await as(owner).delete(`/api/categories/${first.id}`)
    expect((await addCategory('Garage')).status).toBe(201)
  })
})

describe('the names on all lists of a household: at most 2000', () => {
  test('removed names and archived chores count too, and logging still works', async () => {
    const lists = await saveChores(10, { hasOptions: true, membersAddOptions: true })
    const [open, archived, ...rest] = lists
    await archived.update({ isActive: false })
    await saveNames(open, 199, { isActive: false })
    await saveNames(archived, 200)
    for (const task of rest) {
      await saveNames(task, 200)
    }

    expect((await addName(owner, open, 'Soup')).status).toBe(201)
    expectRefused(await addName(owner, open, 'Stew'), LISTS_FULL)
    expectRefused(
      await addChore({ hasOptions: true, options: [{ label: 'Stew', points: 1 }] }),
      LISTS_FULL,
    )
    const plain = await addChore()
    expect(plain.status).toBe(201)
    expect((await complete(owner, plain.body.task, {})).status).toBe(201)
  })
})
