// The kinds of dinner, and the dishes under them.

const { DateTime } = require('luxon')
const { newUser, newMemberOf, as, createTask, complete, completeLongAgo } = require('./helpers')

let owner
let member
let dinner

// "Make dinner" with its 15 kinds and no dishes: 2 points at medium priority (x2).
function createDinner(user, fields = {}) {
  return createTask(user, {
    name: 'Make dinner',
    basePoints: 2,
    priority: 'medium',
    hasOptions: true,
    membersAddOptions: true,
    withKinds: true,
    options: [],
    ...fields,
  })
}

beforeEach(async () => {
  owner = await newUser('Mia')
  member = await newMemberOf(owner, 'Leo')
  dinner = await createDinner(owner)
})

const pathOf = (option) => `/api/tasks/${dinner.id}/options${option ? `/${option.id}` : ''}`
const add = (user, body) => as(user).post(pathOf()).send(body)
const change = (option, body) => as(owner).patch(pathOf(option)).send(body)
const remove = (option) => as(owner).delete(pathOf(option))

async function listNow() {
  const tasks = (await as(owner).get('/api/tasks')).body.tasks
  return tasks.find((task) => task.id === dinner.id).options
}

async function named(label) {
  return (await listNow()).find((option) => option.label === label)
}

async function addDish(label, kindLabel, user = owner) {
  const kind = await named(kindLabel)
  return (await add(user, { label, parentId: kind.id })).body.option
}

// The points of all logs of the household, the lowest first.
async function pointsOfLogs() {
  const { completions } = (await as(owner).get('/api/completions/page')).body
  return completions.map((log) => log.pointsEarned).sort((a, b) => a - b)
}

test('a new name that is not text is refused', async () => {
  for (const label of [{ toString: 1 }, {}, ['Tacos'], 5, true]) {
    const res = await add(member, { label })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Option name must be text.')
  }
  expect((await add(member, {})).body.error).toBe('Option name is required.')
  expect(await listNow()).toHaveLength(15)
})

describe('a chore with kinds', () => {
  test('starts with 15 kinds in one order, all worth the same as the chore', () => {
    expect(dinner.options.map((kind) => kind.label)).toEqual([
      'Pasta',
      'Tacos and wraps',
      'Pizza',
      'Soup and noodles',
      'Curry and stew',
      'Rice',
      'Meat',
      'Fish',
      'Burgers and bread',
      'Salad and bowls',
      'Veggies',
      'Eggs and pancakes',
      'Takeaway',
      'Leftovers',
      'Other',
    ])
    expect(dinner.options[0]).toMatchObject({
      kindKey: 'pasta',
      parentId: null,
      points: 2,
      followsPoints: true,
    })
  })

  test('puts the dishes it is made with under them', async () => {
    const task = await createDinner(owner, { options: [{ label: 'Taco wraps', points: 3 }] })
    const wraps = task.options.find((option) => option.kindKey === 'wraps')

    expect(task.options.find((option) => option.label === 'Taco wraps')).toMatchObject({
      parentId: wraps.id,
      points: 3,
      followsPoints: false,
    })
  })

  test('is only possible where members add options', async () => {
    const res = await as(owner)
      .post('/api/tasks')
      .send({ name: 'Make dinner', basePoints: 2, withKinds: true })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Only a chore where members add options can have kinds.')
  })

  test('a kind is a normal pick, and can be deleted with the chore', async () => {
    const pasta = await named('Pasta')
    await addDish('Carbonara', 'Pasta')

    const log = await complete(member, dinner, { selectedOptionId: pasta.id, quantity: 2 })
    await as(owner).patch(`/api/tasks/${dinner.id}/archive`)
    const deleted = await as(owner).delete(`/api/tasks/${dinner.id}`).send({
      confirmName: 'Make dinner',
    })

    expect(log.body.completion).toMatchObject({ option: { label: 'Pasta' }, pointsEarned: 8 })
    expect(deleted.status).toBe(200)
  })
})

describe('adding a dish', () => {
  test('a member adds one under a kind, and it follows the points', async () => {
    const pasta = await named('Pasta')

    const res = await add(member, { label: 'Carbonara', parentId: pasta.id })
    const log = await complete(member, dinner, { selectedOptionId: res.body.option.id })

    expect(res.status).toBe(201)
    expect(res.body.option).toMatchObject({ parentId: pasta.id, points: 2, followsPoints: true })
    expect(log.body.completion.pointsEarned).toBe(4)
  })

  test('without a kind, its words pick one, and an unclear one goes under Other', async () => {
    const wraps = await named('Tacos and wraps')
    const other = await named('Other')

    const clear = await add(member, { label: 'Chicken wraps' })
    const unclear = await add(member, { label: 'Sushi' })

    expect(clear.body.option.parentId).toBe(wraps.id)
    expect(unclear.body.option.parentId).toBe(other.id)
  })

  test('its words still find a kind with another name, and Other when the kind is gone', async () => {
    const fish = await named('Fish')
    await change(fish, { label: 'From the sea' })
    await remove(await named('Soup and noodles'))

    const salmon = await add(member, { label: 'Salmon' })
    const soup = await add(member, { label: 'Tomato soup' })

    expect(salmon.body.option.parentId).toBe(fish.id)
    expect(soup.body.option.parentId).toBe((await named('Other')).id)
  })

  test('only an admin adds a kind', async () => {
    const byMember = await add(member, { label: 'Barbecue', parentId: null })
    const byAdmin = await add(owner, { label: 'Barbecue', parentId: null })
    const dish = await add(member, { label: 'Corn', parentId: byAdmin.body.option.id })

    expect(byMember.status).toBe(403)
    expect(byMember.body.error).toBe('Only an admin can add a kind.')
    expect(byAdmin.body.option).toMatchObject({ parentId: null, kindKey: null })
    expect(dish.status).toBe(201)
  })

  test('the parent must be a kind of the same chore, so there is no third level', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const second = await createDinner(owner)
    const stranger = await newUser('stranger')
    const theirs = await createDinner(stranger)
    const parents = [carbonara.id, second.options[0].id, theirs.options[0].id, 'pasta', 0, [1]]

    for (const parentId of parents) {
      const res = await add(owner, { label: 'Nope', parentId })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('That kind is not on the list of this chore.')
    }
    expect((await add(stranger, { label: 'Nope' })).status).toBe(404)
  })

  test('a chore without kinds has no parents', async () => {
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      membersAddOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    const path = `/api/tasks/${gym.id}/options`

    const under = await as(owner).post(path).send({ label: 'Bench', parentId: gym.options[0].id })
    const top = await as(member).post(path).send({ label: 'Bench', parentId: null })

    expect(under.status).toBe(400)
    expect(top.body.option.parentId).toBeNull()
  })

  test('a removed dish comes back with its logs, under the kind it is added to now', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    await complete(member, dinner, { selectedOptionId: carbonara.id })
    await remove(carbonara)
    const eggs = await named('Eggs and pancakes')

    const res = await add(member, { label: 'carbonara', parentId: eggs.id })

    expect(res.status).toBe(201)
    expect(res.body.option).toMatchObject({ id: carbonara.id, isActive: true, parentId: eggs.id })
  })

  test('a removed kind comes back only for an admin', async () => {
    const pizza = await named('Pizza')
    await complete(owner, dinner, { selectedOptionId: pizza.id })
    await remove(pizza)

    const byMember = await add(member, { label: 'Pizza' })
    const byAdmin = await add(owner, { label: 'Pizza', parentId: null })

    expect(byMember.status).toBe(403)
    expect(byAdmin.body.option).toMatchObject({ id: pizza.id, kindKey: 'pizza', parentId: null })
  })

  test('a removed name comes back with the points an admin sends, wherever it stands', async () => {
    await change(await named('Pasta'), { points: 5 })
    const carbonara = await addDish('Carbonara', 'Pasta')
    const pizza = await named('Pizza')
    for (const option of [carbonara, pizza]) {
      await complete(member, dinner, { selectedOptionId: option.id })
      await remove(option)
    }

    // The dish stays under Pasta (5 points), and the kind at the top (the chore has 2).
    const dish = await add(owner, { label: 'Carbonara', parentId: null, points: 2 })
    const kind = await add(owner, {
      label: 'Pizza',
      parentId: (await named('Pasta')).id,
      points: 5,
    })

    expect(dish.body.option).toMatchObject({ id: carbonara.id, points: 2 })
    expect(kind.body.option).toMatchObject({ id: pizza.id, parentId: null, points: 5 })
  })
})

describe('moving a dish', () => {
  test('an admin moves it to another kind, and it stays worth the same', async () => {
    const takeaway = await named('Takeaway')
    await change(takeaway, { points: 1 })
    const sushi = await addDish('Sushi', 'Other')
    await complete(member, dinner, { selectedOptionId: sushi.id })

    const res = await change(sushi, { parentId: takeaway.id })

    expect(res.body.option).toMatchObject({
      parentId: takeaway.id,
      points: 2,
      followsPoints: false,
    })
    expect(await pointsOfLogs()).toEqual([4])
  })

  test('a kind can not move, and a dish must stay under a kind of its chore', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const gnocchi = await addDish('Gnocchi', 'Pasta')
    const meat = await named('Meat')

    const kind = await change(meat, { parentId: carbonara.parentId })
    const underDish = await change(gnocchi, { parentId: carbonara.id })
    const nowhere = await change(gnocchi, { parentId: null })

    expect(kind.body.error).toBe('Only a name under a kind can move to another kind.')
    expect([kind.status, underDish.status, nowhere.status]).toEqual([400, 400, 400])
  })

  test('a member can not move, rename, change the points or remove', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta', member)
    const meat = await named('Meat')
    const path = pathOf(carbonara)

    for (const body of [{ parentId: meat.id }, { label: 'Nope' }, { points: 100 }]) {
      expect((await as(member).patch(path).send(body)).status).toBe(403)
    }
    expect((await as(member).delete(path)).status).toBe(403)
  })
})

describe('the points of a dish', () => {
  test('follow the chore until an admin sets them, and null follows again', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const lasagne = await addDish('Lasagne', 'Pasta')
    await complete(member, dinner, { selectedOptionId: carbonara.id })
    await complete(member, dinner, { selectedOptionId: lasagne.id })

    const own = await change(lasagne, { points: 4 })
    await as(owner).patch(`/api/tasks/${dinner.id}`).send({ basePoints: 3 })
    const changed = await pointsOfLogs()
    const again = await change(lasagne, { points: null })

    expect(own.body.option).toMatchObject({ points: 4, followsPoints: false })
    expect(changed).toEqual([6, 8])
    expect(again.body.option).toMatchObject({ points: 3, followsPoints: true })
    expect(await pointsOfLogs()).toEqual([6, 6])
  })

  test('follow the kind when an admin sets the points of the kind', async () => {
    const pizza = await named('Pizza')
    const frozen = await addDish('Frozen pizza', 'Pizza')
    await complete(member, dinner, { selectedOptionId: frozen.id })

    await change(pizza, { points: 1 })

    expect((await named('Frozen pizza')).points).toBe(1)
    expect(await pointsOfLogs()).toEqual([2])
    const { members } = (await as(owner).get('/api/group/points')).body
    expect(members.find((person) => person.id === member.id).points).toBe(2)
  })

  test('the same number as the chore means that it follows it', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')

    const res = await change(carbonara, { points: 2 })

    expect(res.body.option.followsPoints).toBe(true)
  })

  test('a new chore: a name with the number of the chore follows it, on a fixed list none does', async () => {
    const fields = {
      name: 'Gym',
      basePoints: 5,
      hasOptions: true,
      options: [
        { label: 'Push', points: 5 },
        { label: 'Cardio', points: 3 },
      ],
    }
    const open = await createTask(owner, { ...fields, membersAddOptions: true })
    const fixed = await createTask(owner, fields)

    const pointsAfterChange = []
    for (const task of [open, fixed]) {
      const res = await as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 8 })
      pointsAfterChange.push(res.body.task.options.map((option) => option.points))
    }

    expect(pointsAfterChange).toEqual([
      [8, 3],
      [5, 3],
    ])
  })

  test('a wrong number is refused, and a fixed list needs one', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })

    for (const points of [-1, 101, 1.5, 'many', [2]]) {
      expect((await change(carbonara, { points })).status).toBe(400)
    }
    const none = await as(owner)
      .patch(`/api/tasks/${gym.id}/options/${gym.options[0].id}`)
      .send({ points: null })
    expect(none.status).toBe(400)
  })
})

describe('removing a kind', () => {
  test('sends its dishes to Other, and every log keeps its points', async () => {
    const pizza = await named('Pizza')
    const homemade = await addDish('Homemade pizza', 'Pizza')
    const frozen = await addDish('Frozen pizza', 'Pizza')
    await change(pizza, { points: 3 })
    await change(homemade, { points: 6 })
    for (const option of [pizza, homemade, frozen]) {
      await complete(member, dinner, { selectedOptionId: option.id })
    }
    const before = await pointsOfLogs()

    const res = await remove(pizza)
    const other = await named('Other')

    expect(before).toEqual([6, 6, 12])
    expect(res.status).toBe(200)
    expect(await named('Homemade pizza')).toMatchObject({ parentId: other.id, points: 6 })
    expect(await named('Frozen pizza')).toMatchObject({ parentId: other.id, points: 3 })
    expect((await named('Pizza')).isActive).toBe(false)
    expect(await pointsOfLogs()).toEqual(before)
  })

  test('Other stays', async () => {
    const res = await remove(await named('Other'))

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"Other" stays: names go there when their kind is removed.')
  })
})

describe('the numbers', () => {
  test('the list says how often each name was picked in the last 90 days', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const daysAgo = (days) =>
      DateTime.now().setZone('Europe/Oslo').minus({ days }).set({ hour: 12 }).toISO()
    const body = { selectedOptionId: carbonara.id }
    await complete(member, dinner, { ...body, quantity: 3 })
    await completeLongAgo(owner, dinner, { ...body, completedAt: daysAgo(89) })
    await completeLongAgo(owner, dinner, { ...body, completedAt: daysAgo(90) })

    expect((await named('Carbonara')).timesLately).toBe(4)
    expect((await named('Pasta')).timesLately).toBe(0)
  })

  test('the list says when each name was picked last', async () => {
    const carbonara = await addDish('Carbonara', 'Pasta')
    const body = { selectedOptionId: carbonara.id }
    const times = [
      '2026-10-03T10:00:00.000Z',
      '2026-11-04T18:00:00.000Z',
      '2026-09-01T10:00:00.000Z',
    ]
    for (const completedAt of times) {
      await completeLongAgo(owner, dinner, { ...body, completedAt })
    }
    // A log without a name is a log of the chore, and of no name.
    await completeLongAgo(owner, dinner, { completedAt: '2026-12-01T17:00:00.000Z' })

    expect((await named('Carbonara')).lastLoggedAt).toBe('2026-11-04T18:00:00.000Z')
    expect((await named('Pasta')).lastLoggedAt).toBeNull()
    const list = await as(owner).get('/api/tasks')
    const listed = list.body.tasks.find((task) => task.id === dinner.id)
    expect(listed.lastLoggedAt).toBe('2026-12-01T17:00:00.000Z')
  })

  test('on the page of the chore, a kind was logged last when one of its dishes was', async () => {
    const pasta = await named('Pasta')
    const carbonara = await addDish('Carbonara', 'Pasta')
    for (const [option, completedAt] of [
      [pasta, '2026-11-01T18:00:00.000Z'],
      [carbonara, '2026-11-04T18:00:00.000Z'],
    ]) {
      await completeLongAgo(owner, dinner, { selectedOptionId: option.id, completedAt })
    }

    const res = await as(owner).get(`/api/stats/chores/${dinner.id}?period=all`)

    const [kind] = res.body.options
    expect(kind).toMatchObject({ label: 'Pasta', lastLoggedAt: '2026-11-04T18:00:00.000Z' })
  })

  test('the page of the chore adds the dishes up per kind, and says who made them', async () => {
    const pasta = await named('Pasta')
    const carbonara = await addDish('Carbonara', 'Pasta')
    const lasagne = await addDish('Lasagne', 'Pasta')
    await addDish('Gnocchi', 'Pasta') // never made
    const pizza = await named('Pizza')
    for (const [user, option, quantity] of [
      [member, pasta, 2],
      [member, carbonara, 1],
      [owner, lasagne, 3],
      [member, lasagne, 1],
      [member, pizza, 1],
    ]) {
      await complete(user, dinner, { selectedOptionId: option.id, quantity })
    }

    const res = await as(owner).get(`/api/stats/chores/${dinner.id}?period=all`)

    expect(res.body.times).toBe(8)
    expect(res.body.options).toEqual([
      {
        id: pasta.id,
        label: 'Pasta',
        times: 7,
        people: [
          { id: owner.id, times: 3 },
          { id: member.id, times: 4 },
        ],
        names: [
          {
            id: lasagne.id,
            label: 'Lasagne',
            times: 4,
            people: [
              { id: owner.id, times: 3 },
              { id: member.id, times: 1 },
            ],
            lastLoggedAt: expect.any(String),
          },
          {
            id: carbonara.id,
            label: 'Carbonara',
            times: 1,
            people: [{ id: member.id, times: 1 }],
            lastLoggedAt: expect.any(String),
          },
        ],
        lastLoggedAt: expect.any(String),
      },
      {
        id: pizza.id,
        label: 'Pizza',
        times: 1,
        people: [{ id: member.id, times: 1 }],
        lastLoggedAt: expect.any(String),
      },
    ])
  })
})
