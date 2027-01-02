const { newUser, as, createChore } = require('./helpers')
const { sequelize } = require('../models')
const { addChoreList } = require('../services/choreList')

const LIST = [
  {
    category: 'Kitchen',
    chores: [
      { name: 'Dishes', basePoints: 2, priority: 'medium' },
      { name: 'Wipe the table', basePoints: 1, priority: 'low' },
    ],
  },
]

const LIST_WITH_NAMES = [
  {
    category: null,
    chores: [
      {
        name: 'Sport',
        basePoints: 5,
        priority: 'low',
        options: [
          { label: 'Swim', points: 5 },
          { label: 'Walk', points: 3 },
        ],
        membersAddOptions: true,
      },
    ],
  },
]

function load(user, list = LIST) {
  return sequelize.transaction((t) =>
    addChoreList(list, { householdId: user.householdId, userId: user.id }, t),
  )
}

async function choreNames(user) {
  const chores = (await as(user).get('/api/chores')).body.chores
  return chores.map((chore) => chore.name).sort((a, b) => a.localeCompare(b))
}

describe('loading a chore list', () => {
  test('a chore with no category keeps its names, each with its own points', async () => {
    const owner = await newUser()

    const added = await load(owner, LIST_WITH_NAMES)

    const [sport] = (await as(owner).get('/api/chores')).body.chores
    expect(added).toBe(1)
    expect(sport.category).toBeNull()
    expect(sport.options.map(({ label, points }) => [label, points])).toEqual([
      ['Swim', 5],
      ['Walk', 3],
    ])
  })

  test('loading it twice adds each chore once', async () => {
    const owner = await newUser()

    const first = await load(owner)
    const second = await load(owner)

    expect([first, second]).toEqual([2, 0])
    expect(await choreNames(owner)).toEqual(['Dishes', 'Wipe the table'])
  })

  test('skips a chore the household has already, also in other letter case', async () => {
    const owner = await newUser()
    await createChore(owner, { name: 'dishes', basePoints: 5 })

    const added = await load(owner)

    expect(added).toBe(1)
    expect(await choreNames(owner)).toEqual(['dishes', 'Wipe the table'])
  })

  test('uses a category the household has already', async () => {
    const owner = await newUser()
    await as(owner).post('/api/categories').send({ name: 'kitchen' })

    await load(owner)
    const categories = (await as(owner).get('/api/categories')).body.categories

    expect(categories.map((c) => c.name)).toEqual(['kitchen'])
  })
})
