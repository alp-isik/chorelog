// The most chores and categories of a household, and the most names on its lists
// (services/choreLimits.js).
// The rows are made in the database, so the tests do not send hundreds of requests.
const { newUser, newMemberOf, as, createChore, logChore } = require('./helpers')
const { Category, Chore, ChoreOption } = require('../models')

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
  return createChore(owner, { name, hasOptions: true, membersAddOptions: true, options })
}

function saveNames(chore, count, fields = {}) {
  const rows = labels(count).map(({ label }) => ({
    choreId: chore.id,
    label,
    points: 1,
    ...fields,
  }))
  return ChoreOption.bulkCreate(rows)
}

function saveChores(count, fields = {}) {
  const chore = {
    name: 'Chore',
    basePoints: 1,
    householdId: owner.householdId,
    createdByUserId: owner.id,
  }
  return Chore.bulkCreate(Array.from({ length: count }, () => ({ ...chore, ...fields })))
}

const addName = (user, chore, label) =>
  as(user).post(`/api/chores/${chore.id}/options`).send({ label })
const addChore = (fields) =>
  as(owner)
    .post('/api/chores')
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
    expect(most.body.chore.options).toHaveLength(200)
    expectRefused(tooMany, LIST_FULL)
    expectRefused(withKinds, LIST_FULL)
  })

  test('two people who add the last one at the same moment do not pass it', async () => {
    const member = await newMemberOf(owner)
    const chore = await openList('Make dinner')
    await saveNames(chore, 199)

    const results = await Promise.all([
      addName(owner, chore, 'Soup'),
      addName(member, chore, 'Stew'),
      addName(owner, chore, 'Salad'),
    ])

    expect(results.map((res) => res.status).sort()).toEqual([201, 400, 400])
    expect(await ChoreOption.count({ where: { choreId: chore.id } })).toBe(200)
  })

  test('a removed name makes room, and comes back only when there is room', async () => {
    const chore = await openList('Make dinner', [{ label: 'Tacos' }])
    const [tacos] = chore.options
    await saveNames(chore, 199)
    const path = `/api/chores/${chore.id}/options/${tacos.id}`
    await logChore(owner, chore, { selectedOptionId: tacos.id })

    expectRefused(await addName(owner, chore, 'Soup'), LIST_FULL)
    await as(owner).delete(path)
    const soup = await addName(owner, chore, 'Soup')
    expect(soup.status).toBe(201)

    expectRefused(await addName(owner, chore, 'Tacos'), LIST_FULL)
    expectRefused(await as(owner).patch(path).send({ isActive: true }), LIST_FULL)
    // Other changes to a full list still work.
    expect((await as(owner).patch(path).send({ label: 'Fish tacos' })).status).toBe(200)

    await as(owner).delete(`/api/chores/${chore.id}/options/${soup.body.option.id}`)
    expect((await addName(owner, chore, 'Fish tacos')).body.option.id).toBe(tacos.id)
  })
})

describe('the chores of a household: at most 300', () => {
  test('two at the same moment do not pass it, and another household is free to add', async () => {
    await saveChores(299)
    const neighbour = await newUser('neighbour')

    const results = await Promise.all([addChore(), addChore(), addChore()])

    expect(results.map((res) => res.status).sort()).toEqual([201, 400, 400])
    expectRefused(await addChore(), HOME_FULL)
    expect((await createChore(neighbour, { name: 'Dishes', basePoints: 1 })).id).toBeDefined()
  })

  test('archived ones do not count, and one comes back only when there is room', async () => {
    const [archived] = await saveChores(20, { isActive: false })
    const [first] = await saveChores(299)
    const bringBack = (chore) => as(owner).patch(`/api/chores/${chore.id}/reactivate`)

    expect((await addChore()).status).toBe(201)
    expectRefused(await bringBack(archived), HOME_FULL)
    // Sent twice: it is back already.
    expect((await bringBack(first)).status).toBe(200)

    await as(owner).patch(`/api/chores/${first.id}/archive`)
    expect((await bringBack(archived)).status).toBe(200)
  })

  test('with the archived ones at most 2000, and one of those can still come back', async () => {
    const [archived] = await saveChores(1999, { isActive: false })

    const last = await addChore()
    expect(last.status).toBe(201)
    expectRefused(await addChore(), HOME_FULL_OF_OLD)
    expect((await as(owner).patch(`/api/chores/${archived.id}/reactivate`)).status).toBe(200)

    await as(owner).delete(`/api/chores/${last.body.chore.id}`)
    expect((await addChore()).status).toBe(201)
  })

  test('the last one sent again, after a lost answer, is still that one', async () => {
    await saveChores(299)
    const chore = { requestId: 'a1b2c3d4e5f60718' }

    const [first, second] = await Promise.all([addChore(chore), addChore(chore)])

    expect([first.status, second.status]).toEqual([201, 201])
    expect(second.body.chore.id).toBe(first.body.chore.id)
  })
})

describe('the categories of a household: at most 100', () => {
  test('two at the same moment do not pass it, and a deleted one makes room', async () => {
    const rows = labels(99, 'Room').map(({ label }) => ({
      name: label,
      householdId: owner.householdId,
    }))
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
    for (const chore of rest) {
      await saveNames(chore, 200)
    }

    expect((await addName(owner, open, 'Soup')).status).toBe(201)
    expectRefused(await addName(owner, open, 'Stew'), LISTS_FULL)
    expectRefused(
      await addChore({ hasOptions: true, options: [{ label: 'Stew', points: 1 }] }),
      LISTS_FULL,
    )
    const plain = await addChore()
    expect(plain.status).toBe(201)
    expect((await logChore(owner, plain.body.chore, {})).status).toBe(201)
  })
})
