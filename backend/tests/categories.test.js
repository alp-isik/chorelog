const { newUser, newMemberOf, as, sendDuring } = require('./helpers')
const { Category, User } = require('../models')

let admin

beforeAll(async () => {
  admin = await newUser('admin')
})

async function createCategory(user, name) {
  const res = await as(user).post('/api/categories').send({ name })
  return res.body.category
}

test('admin can create a category', async () => {
  const res = await as(admin).post('/api/categories').send({ name: 'Kitchen' })

  expect(res.status).toBe(201)
  expect(res.body.category.name).toBe('Kitchen')
  expect(res.body.category.householdId).toBe(admin.householdId)
})

test("the same name can't exist twice in one household, whatever the letter case", async () => {
  await createCategory(admin, 'Bathroom')

  const res = await as(admin).post('/api/categories').send({ name: 'bathroom' })

  expect(res.status).toBe(409)
  expect(res.body.error).toBe('A category with that name already exists.')
})

test('two households can each have a category with the same name', async () => {
  const otherAdmin = await newUser('other')
  await createCategory(admin, 'Garden')

  const res = await as(otherAdmin).post('/api/categories').send({ name: 'Garden' })

  expect(res.status).toBe(201)
})

test('an empty name, only spaces or a number is rejected', async () => {
  const empty = await as(admin).post('/api/categories').send({ name: '' })
  const blank = await as(admin).post('/api/categories').send({ name: '   ' })
  const number = await as(admin).post('/api/categories').send({ name: 7 })

  expect(empty.status).toBe(400)
  expect(blank.status).toBe(400)
  expect(blank.body.error).toBe("Category name can't be blank.")
  expect(number.status).toBe(400)
})

test("spaces around a name go, so ' Hall ' and 'Hall' are the same name", async () => {
  const created = await as(admin).post('/api/categories').send({ name: ' Hall ' })
  const again = await as(admin).post('/api/categories').send({ name: 'Hall' })

  expect(created.body.category.name).toBe('Hall')
  expect(again.status).toBe(409)
})

test('a missing name is rejected', async () => {
  const res = await as(admin).post('/api/categories').send({})

  expect(res.status).toBe(400)
})

test("the list only shows your own household's categories, sorted by name", async () => {
  const owner = await newUser('owner')
  const outsider = await newUser('outsider')
  await createCategory(owner, 'Meals')
  await createCategory(owner, 'Gym')
  await createCategory(outsider, 'Secret')

  const res = await as(owner).get('/api/categories')

  expect(res.status).toBe(200)
  expect(res.body.categories.map((c) => c.name)).toEqual(['Gym', 'Meals'])
})

test('admin can rename a category', async () => {
  const category = await createCategory(admin, 'Livingroom')

  const res = await as(admin).patch(`/api/categories/${category.id}`).send({ name: 'Living room' })

  expect(res.status).toBe(200)
  expect(res.body.category.name).toBe('Living room')
})

describe('the picture of a category', () => {
  test('is none until an admin picks one, when they make it or later', async () => {
    const owner = await newUser('owner')

    const plain = await as(owner).post('/api/categories').send({ name: 'Attic' })
    const picked = await as(owner).post('/api/categories').send({ name: 'Walks', picture: 'dog' })
    const later = await as(owner)
      .patch(`/api/categories/${plain.body.category.id}`)
      .send({ picture: 'home' })

    expect(plain.body.category.picture).toBeNull()
    expect(picked.status).toBe(201)
    expect(picked.body.category.picture).toBe('dog')
    expect(later.status).toBe(200)
    expect(later.body.category).toMatchObject({ name: 'Attic', picture: 'home' })
  })

  test('comes with the categories, the chores and the page of a chore', async () => {
    const owner = await newUser('owner')
    const created = await as(owner).post('/api/categories').send({ name: 'Walks', picture: 'dog' })
    const { chore } = (
      await as(owner)
        .post('/api/chores')
        .send({ name: 'Long walk', basePoints: 3, categoryId: created.body.category.id })
    ).body

    const categories = await as(owner).get('/api/categories')
    const chores = await as(owner).get('/api/chores')
    const page = await as(owner).get(`/api/stats/chores/${chore.id}`)

    expect(categories.body.categories[0].picture).toBe('dog')
    expect(chores.body.chores[0].category.picture).toBe('dog')
    expect(page.body.chore.category.picture).toBe('dog')
  })

  test('stays on a rename, and null takes it away again', async () => {
    const owner = await newUser('owner')
    const created = await as(owner).post('/api/categories').send({ name: 'Walks', picture: 'dog' })
    const path = `/api/categories/${created.body.category.id}`

    const renamed = await as(owner).patch(path).send({ name: 'Dog walks' })
    const cleared = await as(owner).patch(path).send({ picture: null })

    expect(renamed.body.category).toMatchObject({ name: 'Dog walks', picture: 'dog' })
    expect(cleared.status).toBe(200)
    expect(cleared.body.category).toMatchObject({ name: 'Dog walks', picture: null })
  })

  test.each([
    ['a name that is not in it', 'dragon'],
    ['a path', '../logo/large'],
    ['no text', ''],
    ['a number', 7],
    ['a list', ['dog']],
    ['an object', { name: 'dog' }],
    ['true', true],
  ])('is only one of the library: %s is refused and changes nothing', async (_, picture) => {
    const owner = await newUser('owner')
    const category = await createCategory(owner, 'Walks')

    const create = await as(owner).post('/api/categories').send({ name: 'Second', picture })
    const update = await as(owner).patch(`/api/categories/${category.id}`).send({ picture })
    const list = await as(owner).get('/api/categories')

    expect(create.status).toBe(400)
    expect(create.body.error).toBe('Pick a picture from the library, or none.')
    expect(update.status).toBe(400)
    expect(list.body.categories).toHaveLength(1)
    expect(list.body.categories[0].picture).toBeNull()
  })

  test('is not for a member or another household to change', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const outsider = await newUser('outsider')
    const { id } = await createCategory(owner, 'Walks')

    const byMember = await as(member).patch(`/api/categories/${id}`).send({ picture: 'dog' })
    const byOutsider = await as(outsider).patch(`/api/categories/${id}`).send({ picture: 'dog' })

    expect(byMember.status).toBe(403)
    expect(byOutsider.status).toBe(404)
  })
})

// Each change waits for the household lock, and then checks again.
describe('a change of a category at the same moment as another change', () => {
  test('is refused for an admin who just became a member', async () => {
    const owner = await newUser('owner')
    const admin = await newMemberOf(owner, 'admin')
    const setRole = (role, transaction) =>
      User.update({ role }, { where: { id: admin.id }, transaction })
    const walks = await createCategory(owner, 'Walks')
    const requests = [
      () => as(admin).post('/api/categories').send({ name: 'Pets' }),
      () => as(admin).patch(`/api/categories/${walks.id}`).send({ name: 'Pets' }),
      () => as(admin).delete(`/api/categories/${walks.id}`),
    ]

    for (const send of requests) {
      await setRole('admin')
      const demote = (transaction) => setRole('member', transaction)
      const res = await sendDuring(owner.householdId, demote, send)
      expect(res.status).toBe(403)
    }
    const list = await as(owner).get('/api/categories')
    expect(list.body.categories.map((category) => category.name)).toEqual(['Walks'])
  })

  test('says that the category is gone, when it was just deleted', async () => {
    const owner = await newUser('owner')
    const { id } = await createCategory(owner, 'Walks')

    const res = await sendDuring(
      owner.householdId,
      (transaction) => Category.destroy({ where: { id }, transaction }),
      () => as(owner).patch(`/api/categories/${id}`).send({ name: 'Dog walks' }),
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This category is gone already.')
  })
})

test("another household's category can't be renamed or deleted", async () => {
  const outsider = await newUser('outsider')
  const category = await createCategory(admin, 'Office')

  const rename = await as(outsider).patch(`/api/categories/${category.id}`).send({ name: 'Hacked' })
  const remove = await as(outsider).delete(`/api/categories/${category.id}`)

  expect(rename.status).toBe(404)
  expect(remove.status).toBe(404)
})

test('deleting a category leaves its chores uncategorized', async () => {
  const owner = await newUser('owner')
  const category = await createCategory(owner, 'Hallway')
  await as(owner)
    .post('/api/chores')
    .send({ name: 'Sweep', basePoints: 2, categoryId: category.id })

  const res = await as(owner).delete(`/api/categories/${category.id}`)
  const chores = await as(owner).get('/api/chores')

  expect(res.status).toBe(200)
  expect(chores.body.chores).toHaveLength(1)
  expect(chores.body.chores[0].category).toBeNull()
})

test('a member can list categories but not create, rename or delete them', async () => {
  const member = await newMemberOf(admin)
  const category = await createCategory(admin, 'Laundry room')

  const list = await as(member).get('/api/categories')
  const create = await as(member).post('/api/categories').send({ name: 'Nope' })
  const rename = await as(member).patch(`/api/categories/${category.id}`).send({ name: 'Nope' })
  const remove = await as(member).delete(`/api/categories/${category.id}`)

  expect(list.status).toBe(200)
  expect(create.status).toBe(403)
  expect(rename.status).toBe(403)
  expect(remove.status).toBe(403)
})
