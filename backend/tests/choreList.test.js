const { newUser, as, createTask } = require('./helpers')
const { sequelize } = require('../models')
const { addChoreList } = require('../services/choreList')
const { HOME_CHORES } = require('../data/choreLists')

const LIST = [
  {
    category: 'Kitchen',
    chores: [
      { name: 'Dishes', basePoints: 2, priority: 'medium' },
      { name: 'Wipe the table', basePoints: 1, priority: 'low' },
    ],
  },
]

function load(user) {
  return sequelize.transaction((t) =>
    addChoreList(LIST, { groupId: user.groupId, userId: user.id }, t),
  )
}

async function taskNames(user) {
  const tasks = (await as(user).get('/api/tasks')).body.tasks
  return tasks.map((task) => task.name).sort((a, b) => a.localeCompare(b))
}

describe('loading a chore list', () => {
  test('the home list loads whole, and cardio gives less than a day with weights', async () => {
    const owner = await newUser()

    const added = await sequelize.transaction((t) =>
      addChoreList(HOME_CHORES, { groupId: owner.groupId, userId: owner.id }, t),
    )

    const tasks = (await as(owner).get('/api/tasks')).body.tasks
    expect(tasks).toHaveLength(added)
    const gym = tasks.find((task) => task.name === 'Gym time')
    expect(gym.options.map(({ label, points }) => [label, points])).toEqual([
      ['Push', 5],
      ['Pull', 5],
      ['Legs', 5],
      ['Cardio', 3],
    ])
  })

  test('loading it twice adds each chore once', async () => {
    const owner = await newUser()

    const first = await load(owner)
    const second = await load(owner)

    expect([first, second]).toEqual([2, 0])
    expect(await taskNames(owner)).toEqual(['Dishes', 'Wipe the table'])
  })

  test('skips a chore the household has already, also in other letter case', async () => {
    const owner = await newUser()
    await createTask(owner, { name: 'dishes', basePoints: 5 })

    const added = await load(owner)

    expect(added).toBe(1)
    expect(await taskNames(owner)).toEqual(['dishes', 'Wipe the table'])
  })

  test('uses a category the household has already', async () => {
    const owner = await newUser()
    await as(owner).post('/api/categories').send({ name: 'kitchen' })

    await load(owner)
    const categories = (await as(owner).get('/api/categories')).body.categories

    expect(categories.map((c) => c.name)).toEqual(['kitchen'])
  })
})
