const {
  newUser,
  newMemberOf,
  as,
  createTask,
  complete,
  completeLongAgo,
  fakeClock,
} = require('./helpers')
const { sequelize, Task, TaskCompletion } = require('../models')

let admin

beforeAll(async () => {
  admin = await newUser('admin')
})

describe('creating a task', () => {
  test('a simple task with fixed points', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Vacuum', basePoints: 10, priority: 'medium' })

    expect(res.status).toBe(201)
    expect(res.body.task).toMatchObject({
      name: 'Vacuum',
      basePoints: 10,
      priority: 'medium',
      hasOptions: false,
      requiresComment: false,
      isActive: true,
      groupId: admin.groupId,
    })
  })

  test('priority is low unless set', async () => {
    const task = await createTask(admin, { name: 'Dust', basePoints: 1 })

    expect(task.priority).toBe('low')
  })

  test('a task with options keeps them in the order they were sent', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Muscle workout',
        hasOptions: true,
        options: [
          { label: 'Push', points: 5 },
          { label: 'Pull', points: 5 },
          { label: 'Legs', points: 5 },
        ],
      })

    expect(res.status).toBe(201)
    expect(res.body.task.options.map((o) => o.label)).toEqual(['Push', 'Pull', 'Legs'])
    expect(res.body.task.membersAddOptions).toBe(false)
  })

  test('a task with options can let members add options, at points the admin sets', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Make dinner',
        hasOptions: true,
        membersAddOptions: true,
        basePoints: 2,
        options: [{ label: 'Pasta', points: 2 }],
      })

    expect(res.status).toBe(201)
    expect(res.body.task).toMatchObject({ membersAddOptions: true, basePoints: 2 })
  })

  test("a name is required, and only spaces don't count", async () => {
    const missing = await as(admin).post('/api/tasks').send({ basePoints: 5 })
    const blank = await as(admin).post('/api/tasks').send({ name: '   ', basePoints: 5 })

    expect(missing.status).toBe(400)
    expect(missing.body.error).toBe('Chore name is required.')
    expect(blank.status).toBe(400)
  })

  test('basePoints is required when there are no options', async () => {
    const res = await as(admin).post('/api/tasks').send({ name: 'No points' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('The chore needs points, or options with points.')
  })

  test("points can't be negative", async () => {
    const res = await as(admin).post('/api/tasks').send({ name: 'Negative', basePoints: -5 })

    expect(res.status).toBe(400)
  })

  test('hasOptions needs at least one option', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Empty', hasOptions: true, options: [] })

    expect(res.status).toBe(400)
  })

  test('an invalid option means the task is not saved at all', async () => {
    const owner = await newUser('owner')

    const res = await as(owner)
      .post('/api/tasks')
      .send({
        name: 'Half saved',
        hasOptions: true,
        options: [
          { label: 'Fine', points: 1 },
          { label: 'Bad', points: -1 },
        ],
      })
    const tasks = await as(owner).get('/api/tasks')

    expect(res.status).toBe(400)
    expect(tasks.body.tasks).toHaveLength(0)
  })

  test('an unknown priority is rejected', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Urgent', basePoints: 1, priority: 'urgent' })

    expect(res.status).toBe(400)
  })

  test('can use a category from your own group', async () => {
    const category = (await as(admin).post('/api/categories').send({ name: 'Gym' })).body.category

    const task = await createTask(admin, {
      name: 'Cardio',
      basePoints: 3,
      categoryId: category.id,
    })

    expect(task.categoryId).toBe(category.id)
  })

  test("can't use another group's category", async () => {
    const outsider = await newUser('outsider')
    const theirCategory = (await as(outsider).post('/api/categories').send({ name: 'Theirs' })).body
      .category

    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Sneaky', basePoints: 1, categoryId: theirCategory.id })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Category not found.')
  })
})

describe('listing tasks', () => {
  test("shows only your group's active tasks, each with its category", async () => {
    const owner = await newUser('owner')
    const outsider = await newUser('outsider')
    const category = (await as(owner).post('/api/categories').send({ name: 'Kitchen' })).body
      .category
    await createTask(owner, { name: 'Dishes', basePoints: 2, categoryId: category.id })
    await createTask(owner, { name: 'Bins', basePoints: 1 })
    await createTask(outsider, { name: 'Not yours', basePoints: 1 })

    const res = await as(owner).get('/api/tasks')

    expect(res.status).toBe(200)
    // uncategorized first, then by category name
    expect(res.body.tasks.map((t) => t.name)).toEqual(['Bins', 'Dishes'])
    expect(res.body.tasks[0].category).toBeNull()
    expect(res.body.tasks[1].category.name).toBe('Kitchen')
  })

  test('says when each task was last logged, by anyone, with any option', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [
        { label: 'Push', points: 1 },
        { label: 'Pull', points: 1 },
      ],
    })
    const [push, pull] = gym.options
    await completeLongAgo(owner, gym, {
      selectedOptionId: push.id,
      completedAt: '2026-10-01T08:00:00Z',
    })
    await completeLongAgo(member, gym, {
      selectedOptionId: push.id,
      completedAt: '2026-10-03T08:00:00Z',
    })
    await completeLongAgo(owner, gym, {
      selectedOptionId: pull.id,
      completedAt: '2026-10-02T08:00:00Z',
    })

    const tasks = (await as(member).get('/api/tasks')).body.tasks
    const listedGym = tasks.find((task) => task.id === gym.id)

    expect(tasks.find((task) => task.id === dust.id).lastLoggedAt).toBeNull()
    expect(listedGym.lastLoggedAt).toBe('2026-10-03T08:00:00.000Z')
  })
})

describe('who logged a chore last', () => {
  test('is in the list, by name, also for a log of the same second', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    const mop = await createTask(owner, { name: 'Mop', basePoints: 1 })
    const sweep = await createTask(owner, { name: 'Sweep', basePoints: 1 })
    const noon = '2026-10-03T12:00:00Z'
    await completeLongAgo(member, dust, { completedAt: noon })
    // Typed in later, for an earlier day: Leo is still the last.
    await completeLongAgo(owner, dust, { completedAt: '2026-10-01T12:00:00Z' })
    await completeLongAgo(member, mop, { completedAt: noon })
    await completeLongAgo(owner, mop, { completedAt: noon })

    const tasks = (await as(member).get('/api/tasks')).body.tasks
    const lastOf = (chore) => tasks.find((task) => task.id === chore.id).lastLoggedBy

    expect(lastOf(dust)).toEqual({ id: member.id, username: 'Leo' })
    expect(lastOf(mop)).toEqual({ id: owner.id, username: 'Mia' })
    expect(lastOf(sweep)).toBeNull()
  })

  test('comes with who else did it on that day, in the time zone of the household', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    // 23:30 on 2 October in Oslo, then 00:30 and 14:00 on 3 October.
    const late = await newMemberOf(owner, 'Ida')
    await completeLongAgo(late, dust, { completedAt: '2026-10-02T21:30:00Z' })
    await completeLongAgo(member, dust, { completedAt: '2026-10-02T22:30:00Z' })
    await completeLongAgo(owner, dust, { completedAt: '2026-10-03T12:00:00Z' })

    const [task] = (await as(owner).get('/api/tasks')).body.tasks

    expect(task.lastLoggedBy.username).toBe('Mia')
    expect(task.lastLoggedOthers).toEqual([{ userId: member.id, username: 'Leo' }])
  })

  test('shows a deleted account without its name', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    await complete(member, dust, {})
    await as(member).delete('/api/auth/me').send({ currentPassword: member.password })

    const [task] = (await as(owner).get('/api/tasks')).body.tasks

    expect(task.lastLoggedBy).toEqual({ id: member.id, username: 'Deleted member' })
  })
})

describe('your own logs of today', () => {
  // 20:00 on Friday 15 January in Oslo.
  beforeEach(() => fakeClock('2027-01-15T19:00:00Z'))
  afterEach(() => jest.useRealTimers())

  async function myLogs(user) {
    return (await as(user).get('/api/tasks')).body.tasks[0].myLogsToday
  }

  test('are there for their own person only, newest first, also when someone else was later', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const guest = await newMemberOf(owner, 'Ida')
    const dog = await createTask(owner, { name: 'Feed the dog', basePoints: 1 })
    const early = await complete(member, dog, { completedAt: '2027-01-15T07:00:00Z' })
    const evening = await complete(member, dog, {
      completedAt: '2027-01-15T17:16:00Z',
      quantity: 2,
    })
    const later = await complete(owner, dog, { completedAt: '2027-01-15T18:00:00Z' })

    expect(await myLogs(member)).toEqual([
      {
        id: evening.body.completion.id,
        quantity: 2,
        completedAt: '2027-01-15T17:16:00.000Z',
        option: null,
        rooms: [],
        isWholeHome: false,
      },
      expect.objectContaining({ id: early.body.completion.id, quantity: 1 }),
    ])
    expect((await myLogs(owner)).map(({ id }) => id)).toEqual([later.body.completion.id])
    expect(await myLogs(guest)).toEqual([])
  })

  test('the ones of the others are there too, newest first, with what it was', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [{ label: 'Push', points: 2 }],
    })
    const pick = { selectedOptionId: gym.options[0].id }
    // 23:59 on Thursday in Oslo.
    await complete(member, gym, { ...pick, completedAt: '2027-01-14T22:59:00Z' })
    const first = await complete(member, gym, { ...pick, completedAt: '2027-01-15T07:00:00Z' })
    const last = await complete(member, gym, {
      ...pick,
      quantity: 2,
      completedAt: '2027-01-15T17:00:00Z',
    })
    await complete(owner, gym, { ...pick, completedAt: '2027-01-15T18:00:00Z' })

    const [task] = (await as(owner).get('/api/tasks')).body.tasks

    expect(task.othersToday).toEqual([
      {
        id: last.body.completion.id,
        userId: member.id,
        username: 'Leo',
        quantity: 2,
        completedAt: '2027-01-15T17:00:00.000Z',
        option: { label: 'Push' },
        rooms: [],
        isWholeHome: false,
      },
      expect.objectContaining({ id: first.body.completion.id, quantity: 1 }),
    ])
  })

  test('after an Undo only the other one is there, and a log of yesterday never', async () => {
    const owner = await newUser('Mia')
    const dog = await createTask(owner, { name: 'Feed the dog', basePoints: 1 })
    // 23:59 on Thursday in Oslo.
    await complete(owner, dog, { completedAt: '2027-01-14T22:59:00Z' })
    const morning = await complete(owner, dog, { completedAt: '2027-01-15T07:00:00Z' })
    const evening = await complete(owner, dog, { completedAt: '2027-01-15T17:00:00Z' })

    await as(owner).delete(`/api/completions/${evening.body.completion.id}`)
    expect((await myLogs(owner)).map(({ id }) => id)).toEqual([morning.body.completion.id])
    await as(owner).delete(`/api/completions/${morning.body.completion.id}`)
    expect(await myLogs(owner)).toEqual([])
  })

  test('have the name that was picked, also one that was removed from the list', async () => {
    const owner = await newUser('Mia')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [
        { label: 'Push', points: 2 },
        { label: 'Pull', points: 2 },
      ],
    })
    await complete(owner, gym, { selectedOptionId: gym.options[1].id })
    await as(owner).delete(`/api/tasks/${gym.id}/options/${gym.options[1].id}`)

    expect(await myLogs(owner)).toMatchObject([{ option: { label: 'Pull' } }])
  })
})

describe('who did a chore today, and how often', () => {
  // 00:05 on Saturday 16 January in Oslo, where it is UTC+1. In UTC it is
  // still the 15th.
  beforeEach(() => fakeClock('2027-01-15T23:05:00Z'))
  afterEach(() => jest.useRealTimers())

  async function firstTask(user) {
    return (await as(user).get('/api/tasks')).body.tasks[0]
  }

  test("starts again at midnight in the household's time zone", async () => {
    const owner = await newUser('Mia')
    const dog = await createTask(owner, { name: 'Feed the dog', basePoints: 1 })
    // 23:50 on Friday in Oslo.
    await complete(owner, dog, { completedAt: '2027-01-15T22:50:00Z' })

    const afterMidnight = await firstTask(owner)
    expect(afterMidnight.peopleToday).toEqual([])
    expect(afterMidnight.lastLoggedAt).toBe('2027-01-15T22:50:00.000Z')

    // Midnight sharp is today.
    await complete(owner, dog, { completedAt: '2027-01-15T23:00:00Z' })
    const mia = { id: owner.id, username: 'Mia' }
    expect((await firstTask(owner)).peopleToday).toEqual([{ ...mia, times: 1 }])

    // In UTC both were on the 15th, which is still today there.
    await as(owner).patch('/api/group').send({ timeZone: 'UTC' })
    expect((await firstTask(owner)).peopleToday).toEqual([{ ...mia, times: 2 }])
  })

  test('has everyone, most first, an amount of 3 as 3, with any option', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dinner = await createTask(owner, {
      name: 'Make dinner',
      hasOptions: true,
      options: [
        { label: 'Tacos', points: 2 },
        { label: 'Soup', points: 2 },
      ],
    })
    const [tacos, soup] = dinner.options
    await complete(member, dinner, { selectedOptionId: tacos.id, quantity: 3 })
    await complete(owner, dinner, { selectedOptionId: soup.id })
    // Leo, at 23:30 the evening before.
    await complete(member, dinner, {
      selectedOptionId: soup.id,
      quantity: 2,
      completedAt: '2027-01-15T22:30:00Z',
    })

    const task = await firstTask(member)

    expect(task.peopleToday).toEqual([
      { id: member.id, username: 'Leo', times: 3 },
      { id: owner.id, username: 'Mia', times: 1 },
    ])
    expect(task.lastLoggedBy).toEqual({ id: owner.id, username: 'Mia' })
  })

  test('is nobody for a chore that was never logged, and the answer has no household in it', async () => {
    const owner = await newUser('Mia')
    await createTask(owner, { name: 'Dust', basePoints: 1 })

    const task = await firstTask(owner)

    expect(task.peopleToday).toEqual([])
    expect(task).not.toHaveProperty('group')
  })
})

describe('every task answer has the same shape', () => {
  // Like GET /api/tasks: the task with its category and its options, so the
  // app can show an answer without loading the list again.
  test('create, update, archive, reactivate and the archived list', async () => {
    const category = (await as(admin).post('/api/categories').send({ name: 'Gym room' })).body
      .category
    const created = (
      await as(admin)
        .post('/api/tasks')
        .send({
          name: 'Lift',
          categoryId: category.id,
          hasOptions: true,
          options: [
            { label: 'Push', points: 3 },
            { label: 'Pull', points: 4 },
          ],
        })
    ).body.task
    const path = `/api/tasks/${created.id}`

    const answers = [
      created,
      (await as(admin).patch(path).send({ priority: 'high' })).body.task,
      (await as(admin).patch(`${path}/archive`)).body.task,
      (await as(admin).get('/api/tasks/archived')).body.tasks.find((t) => t.id === created.id),
      (await as(admin).patch(`${path}/reactivate`)).body.task,
    ]

    for (const task of answers) {
      expect(task.category).toMatchObject({ id: category.id, name: 'Gym room' })
      expect(task.options.map((o) => o.label)).toEqual(['Push', 'Pull'])
    }
  })
})

describe('updating a task', () => {
  test('changes only the fields that were sent', async () => {
    const task = await createTask(admin, { name: 'Mop', basePoints: 4 })

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ basePoints: 6, priority: 'high' })

    expect(res.status).toBe(200)
    expect(res.body.task).toMatchObject({
      name: 'Mop',
      basePoints: 6,
      priority: 'high',
    })
  })

  test("points can't be changed to a negative number", async () => {
    const task = await createTask(admin, { name: 'Iron', basePoints: 4 })

    const res = await as(admin).patch(`/api/tasks/${task.id}`).send({ basePoints: -1 })

    expect(res.status).toBe(400)
  })

  test('sending categoryId null removes the category', async () => {
    const category = (await as(admin).post('/api/categories').send({ name: 'Bedroom' })).body
      .category
    const task = await createTask(admin, {
      name: 'Make bed',
      basePoints: 1,
      categoryId: category.id,
    })

    const res = await as(admin).patch(`/api/tasks/${task.id}`).send({ categoryId: null })

    expect(res.body.task.categoryId).toBeNull()
  })

  // Each change holds a database connection while it waits for its turn. One that
  // needed a second connection would wait for a free one forever.
  test('many changes of the category at the same moment all work', async () => {
    const { body } = await as(admin).post('/api/categories').send({ name: 'All at once' })
    const task = await createTask(admin, { name: 'Moved often', basePoints: 1 })

    const answers = await Promise.all(
      Array.from({ length: 8 }, () =>
        as(admin).patch(`/api/tasks/${task.id}`).send({ categoryId: body.category.id }),
      ),
    )

    expect(answers.map((res) => res.status)).toEqual(Array(8).fill(200))
  })

  test("another group's task is not found", async () => {
    const outsider = await newUser('outsider')
    const task = await createTask(admin, { name: 'Mine', basePoints: 1 })

    const res = await as(outsider).patch(`/api/tasks/${task.id}`).send({ name: 'Hacked' })

    expect(res.status).toBe(404)
  })

  test('an id that is not a whole number from 1 up is refused', async () => {
    const task = await createTask(admin, { name: 'Keep me', basePoints: 1 })

    // MySQL would read "<id>abc" as the id, and change the real task.
    for (const id of ['abc', '0', '-1', '1.5', `${task.id}abc`, '99999999999']) {
      const res = await as(admin).patch(`/api/tasks/${id}`).send({ name: 'x' })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Invalid id.')
    }

    const list = await as(admin).get('/api/tasks')
    const unchanged = list.body.tasks.find((t) => t.id === task.id)
    expect(unchanged.name).toBe('Keep me')
  })

  test('categoryId 0 or false is refused, not saved', async () => {
    const task = await createTask(admin, { name: 'No zero', basePoints: 1 })

    for (const categoryId of [0, false, '']) {
      const res = await as(admin).patch(`/api/tasks/${task.id}`).send({ categoryId })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Category not found.')
    }
  })

  test("null for a required value gets the app's own message", async () => {
    const task = await createTask(admin, { name: 'Strict', basePoints: 1 })
    const update = (fields) => as(admin).patch(`/api/tasks/${task.id}`).send(fields)

    const priority = await update({ priority: null })
    const points = await update({ basePoints: null })
    const comment = await update({ requiresComment: null })

    expect(priority.status).toBe(400)
    expect(priority.body.error).toBe('Priority is required.')
    expect(points.status).toBe(400)
    expect(points.body.error).toBe('Points is required.')
    expect(comment.status).toBe(400)
    expect(comment.body.error).toBe('requiresComment must be true or false.')
  })

  test('requiresComment must be true or false', async () => {
    const task = await createTask(admin, { name: 'Strict', basePoints: 1 })

    const res = await as(admin).patch(`/api/tasks/${task.id}`).send({ requiresComment: 'yes' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('requiresComment must be true or false.')
  })

  test('a name of only spaces or a number is refused, and spaces around a name go', async () => {
    const task = await createTask(admin, { name: 'Sweep', basePoints: 1 })
    const edit = (name) => as(admin).patch(`/api/tasks/${task.id}`).send({ name })

    const blank = await edit('   ')
    const number = await edit(5)
    const padded = await edit('  Sweep the hall  ')

    expect(blank.status).toBe(400)
    expect(blank.body.error).toBe("Chore name can't be blank.")
    expect(number.status).toBe(400)
    expect(padded.status).toBe(200)
    expect(padded.body.task.name).toBe('Sweep the hall')
  })

  test('a priority that is not low, medium or high is refused', async () => {
    const task = await createTask(admin, { name: 'Mop', basePoints: 1 })

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ priority: ['low'] })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Priority must be low, medium or high.')
  })

  test('a name longer than 255 characters is refused', async () => {
    const task = await createTask(admin, { name: 'Short', basePoints: 1 })

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ name: 'x'.repeat(256) })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Chore name can be at most 255 characters.')
  })
})

describe('wrong input when creating a task', () => {
  test('text that is too long', async () => {
    const longName = await as(admin)
      .post('/api/tasks')
      .send({ name: 'x'.repeat(256), basePoints: 1 })
    const longDescription = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Long', basePoints: 1, description: 'y'.repeat(501) })
    const longLabel = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Long label',
        hasOptions: true,
        options: [{ label: 'z'.repeat(256), points: 1 }],
      })

    expect(longName.status).toBe(400)
    expect(longDescription.status).toBe(400)
    expect(longDescription.body.error).toBe('The description can be at most 500 characters.')
    expect(longLabel.status).toBe(400)
  })

  test('a list is refused as points', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Listed', basePoints: [5] })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Points must be a whole number from 0 to 100.')
  })

  test('basePoints can be at most 100, to keep the points fair', async () => {
    const top = await as(admin).post('/api/tasks').send({ name: 'Top', basePoints: 100 })
    const tooMany = await as(admin).post('/api/tasks').send({ name: 'Too many', basePoints: 101 })
    const raised = await as(admin).patch(`/api/tasks/${top.body.task.id}`).send({ basePoints: 101 })

    expect(top.status).toBe(201)
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error).toBe('Points must be a whole number from 0 to 100.')
    expect(raised.status).toBe(400)
    expect(raised.body.error).toBe('Points must be a whole number from 0 to 100.')
  })

  test('basePoints must be a whole number', async () => {
    for (const basePoints of [1e12, 2 ** 31, 1.5, 'abc']) {
      const res = await as(admin).post('/api/tasks').send({ name: 'Points', basePoints })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Points must be a whole number from 0 to 100.')
    }
  })

  test('hasOptions and requiresComment must be true or false', async () => {
    // "false" is text, and would count as true.
    const hasOptions = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Text flag',
        basePoints: 1,
        hasOptions: 'false',
        options: [{ label: 'A', points: 1 }],
      })
    const requiresComment = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Text flag', basePoints: 1, requiresComment: 'yes' })

    expect(hasOptions.status).toBe(400)
    expect(hasOptions.body.error).toBe('hasOptions must be true or false.')
    expect(requiresComment.status).toBe(400)
  })

  test('membersAddOptions must be true or false, when creating and when updating', async () => {
    const task = await createTask(admin, { name: 'Flag', basePoints: 1 })

    const create = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Text flag', basePoints: 1, membersAddOptions: 'true' })
    const update = await as(admin).patch(`/api/tasks/${task.id}`).send({ membersAddOptions: 1 })

    expect(create.status).toBe(400)
    expect(create.body.error).toBe('membersAddOptions must be true or false.')
    expect(update.status).toBe(400)
    expect(update.body.error).toBe('membersAddOptions must be true or false.')
  })

  test('only a chore with options can let members add options', async () => {
    const task = await createTask(admin, { name: 'Fixed', basePoints: 1 })

    const create = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Fixed too', basePoints: 1, membersAddOptions: true })
    const update = await as(admin).patch(`/api/tasks/${task.id}`).send({ membersAddOptions: true })

    for (const res of [create, update]) {
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Only a chore with options can let members add options.')
    }
  })

  test('categoryId that is not a whole number is refused', async () => {
    const category = (await as(admin).post('/api/categories').send({ name: 'Id check' })).body
      .category

    // MySQL would read "<id>abc" as the id of the real category.
    // A text of 400 digits is too big for a number, and reads as Infinity.
    const wrongIds = [0, false, `${category.id}abc`, [category.id], '9'.repeat(400)]
    for (const categoryId of wrongIds) {
      const res = await as(admin)
        .post('/api/tasks')
        .send({ name: 'Zero', basePoints: 1, categoryId })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Category not found.')
    }
  })

  test('options must be a list of objects', async () => {
    for (const options of [{}, { length: 2 }, [null], 'abc']) {
      const res = await as(admin)
        .post('/api/tasks')
        .send({ name: 'Bad options', hasOptions: true, options })
      expect(res.status).toBe(400)
    }
  })
})

describe('archiving and deleting', () => {
  test('an archived task leaves the list and shows up under archived', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Old chore', basePoints: 1 })

    const archive = await as(owner).patch(`/api/tasks/${task.id}/archive`)
    const active = await as(owner).get('/api/tasks')
    const archived = await as(owner).get('/api/tasks/archived')

    expect(archive.status).toBe(200)
    expect(active.body.tasks).toHaveLength(0)
    expect(archived.body.tasks.map((t) => t.name)).toEqual(['Old chore'])
  })

  test('an archived task can be reactivated', async () => {
    const task = await createTask(admin, { name: 'Comeback', basePoints: 1 })
    await as(admin).patch(`/api/tasks/${task.id}/archive`)

    const res = await as(admin).patch(`/api/tasks/${task.id}/reactivate`)

    expect(res.status).toBe(200)
    expect(res.body.task.isActive).toBe(true)
  })

  test('a task with a log must be archived before it can be deleted', async () => {
    const task = await createTask(admin, { name: 'Still active', basePoints: 1 })
    await complete(admin, task, {})

    const res = await as(admin)
      .delete(`/api/tasks/${task.id}`)
      .send({ confirmName: 'Still active' })

    expect(res.status).toBe(400)
  })

  test('an admin can delete a task that nobody ever logged, and a member cannot', async () => {
    const owner = await newUser('owner')
    const helper = await newMemberOf(owner)
    const task = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    const remove = () => as(helper).delete(`/api/tasks/${task.id}`)

    expect((await remove()).status).toBe(403)
    await as(owner).patch(`/api/group/members/${helper.id}/role`).send({ role: 'admin' })
    expect((await remove()).status).toBe(200)
    expect((await as(owner).get('/api/tasks')).body.tasks).toEqual([])
    expect((await remove()).status).toBe(404)
  })

  test('a log that is being saved at the same moment stops the delete', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    const transaction = await sequelize.transaction()
    const log = await TaskCompletion.create({ taskId: task.id, userId: owner.id }, { transaction })

    const answer = as(owner)
      .delete(`/api/tasks/${task.id}`)
      .then((res) => res) // supertest sends only now
    await new Promise((resolve) => setTimeout(resolve, 300))
    await transaction.commit()

    expect((await answer).status).toBe(400)
    expect(await TaskCompletion.count({ where: { id: log.id } })).toBe(1)
  })

  test('only the owner deletes an archived task', async () => {
    const owner = await newUser('owner')
    const helper = await newMemberOf(owner)
    await as(owner).patch(`/api/group/members/${helper.id}/role`).send({ role: 'admin' })
    const task = await createTask(owner, { name: 'Old', basePoints: 1 })
    await as(owner).patch(`/api/tasks/${task.id}/archive`)

    const res = await as(helper).delete(`/api/tasks/${task.id}`).send({ confirmName: 'Old' })

    expect(res.status).toBe(403)
  })

  test("deleting needs the task's exact name as confirmation", async () => {
    const task = await createTask(admin, { name: 'Careful', basePoints: 1 })
    await as(admin).patch(`/api/tasks/${task.id}/archive`)

    const wrongName = await as(admin)
      .delete(`/api/tasks/${task.id}`)
      .send({ confirmName: 'careful' })
    const noBody = await as(admin).delete(`/api/tasks/${task.id}`)

    expect(wrongName.status).toBe(400)
    expect(wrongName.body.error).toBe(
      'This chore has another name now. Type the new one to delete it.',
    )
    expect(noBody.status).toBe(400)
  })

  test('deleting a task removes its options and completions too', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    await as(owner)
      .post(`/api/tasks/${task.id}/complete`)
      .send({ selectedOptionId: task.options[0].id })
    await as(owner).patch(`/api/tasks/${task.id}/archive`)

    const res = await as(owner).delete(`/api/tasks/${task.id}`).send({ confirmName: 'Gym' })
    const completions = await as(owner).get('/api/completions/page')

    expect(res.status).toBe(200)
    expect(completions.body.completions).toHaveLength(0)
  })

  test('a task deleted while it is being brought back gives 404, not an empty task', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Gone', basePoints: 1 })
    await as(owner).patch(`/api/tasks/${task.id}/archive`)
    // The owner's delete runs between the reactivate's read and its save.
    jest.spyOn(Task.prototype, 'save').mockImplementationOnce(async function () {
      await Task.destroy({ where: { id: this.id } })
      return this
    })

    const res = await as(owner).patch(`/api/tasks/${task.id}/reactivate`)
    jest.restoreAllMocks()

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This chore is gone already.')
  })
})

describe('changing several tasks at once', () => {
  const edit = (user, tasks) => as(user).patch('/api/tasks').send({ tasks })
  const archive = (user, ids) => as(user).patch('/api/tasks/archive').send({ ids })
  const read = (task) => Task.findByPk(task.id)

  async function twoTasks() {
    return [
      await createTask(admin, { name: 'Sweep', basePoints: 1 }),
      await createTask(admin, { name: 'Scrub', basePoints: 2 }),
    ]
  }

  test('each one gets its own fields, and the rest stays', async () => {
    const [sweep, scrub] = await twoTasks()

    const res = await edit(admin, [
      { id: sweep.id, basePoints: 5 },
      { id: scrub.id, roomScope: 'kind', roomKind: 'kitchen' },
    ])

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ids: [sweep.id, scrub.id] })
    expect(await read(sweep)).toMatchObject({ name: 'Sweep', basePoints: 5, roomScope: 'none' })
    expect(await read(scrub)).toMatchObject({ basePoints: 2, roomKind: 'kitchen' })
  })

  test('all or nothing: one wrong value, and no task changes', async () => {
    const [sweep, scrub] = await twoTasks()

    const points = await edit(admin, [
      { id: sweep.id, basePoints: 5 },
      { id: scrub.id, basePoints: 101 },
    ])
    const category = await edit(admin, [
      { id: sweep.id, basePoints: 5 },
      { id: scrub.id, categoryId: 999999 },
    ])

    expect(points.status).toBe(400)
    expect(category.status).toBe(400)
    expect(category.body.error).toBe('Category not found.')
    expect((await read(sweep)).basePoints).toBe(1)
  })

  test('archives them all, and a second try gives the same answer', async () => {
    const tasks = await twoTasks()
    const ids = tasks.map(({ id }) => id)

    const first = await archive(admin, ids)
    const second = await archive(admin, ids)

    expect(first.status).toBe(200)
    expect(first.body).toEqual({ ids })
    expect(second.body).toEqual({ ids })
    expect((await read(tasks[0])).isActive).toBe(false)
    expect((await read(tasks[1])).isActive).toBe(false)
  })

  test('one that is gone, or is of another household, does not stop the rest', async () => {
    const [sweep, gone] = await twoTasks()
    await as(admin).delete(`/api/tasks/${gone.id}`)
    const stranger = await newUser('stranger')
    const theirs = await createTask(stranger, { name: 'Theirs', basePoints: 1 })

    const edited = await edit(
      admin,
      [gone, theirs, sweep].map(({ id }) => ({ id, basePoints: 7 })),
    )
    const archived = await archive(admin, [gone.id, theirs.id, sweep.id])

    expect(edited.body).toEqual({ ids: [sweep.id] })
    expect(archived.body).toEqual({ ids: [sweep.id] })
    expect(await read(theirs)).toMatchObject({ basePoints: 1, isActive: true })
  })

  test('refuses a member, a wrong list and more than 300', async () => {
    const member = await newMemberOf(admin)
    const [sweep] = await twoTasks()
    const many = Array.from({ length: 301 }, (_, index) => index + 1)

    expect((await edit(member, [{ id: sweep.id, basePoints: 9 }])).status).toBe(403)
    expect((await archive(member, [sweep.id])).status).toBe(403)
    for (const wrong of [undefined, [], 'all', [null], [{ basePoints: 1 }]]) {
      expect((await edit(admin, wrong)).status).toBe(400)
    }
    for (const wrong of [undefined, [], sweep.id, ['4abc'], many]) {
      expect((await archive(admin, wrong)).status).toBe(400)
    }
    expect(
      (
        await edit(
          admin,
          many.map((id) => ({ id })),
        )
      ).status,
    ).toBe(400)
    expect(await read(sweep)).toMatchObject({ basePoints: 1, isActive: true })
  })
})

describe('what a member may do', () => {
  test('list tasks, but not create, change, archive or delete them', async () => {
    const member = await newMemberOf(admin)
    const task = await createTask(admin, { name: "Admin's task", basePoints: 1 })

    const list = await as(member).get('/api/tasks')
    const create = await as(member).post('/api/tasks').send({ name: 'Nope', basePoints: 1 })
    const update = await as(member).patch(`/api/tasks/${task.id}`).send({ name: 'Nope' })
    const archive = await as(member).patch(`/api/tasks/${task.id}/archive`)
    const archivedList = await as(member).get('/api/tasks/archived')
    const remove = await as(member).delete(`/api/tasks/${task.id}`)

    expect(list.status).toBe(200)
    expect(create.status).toBe(403)
    expect(update.status).toBe(403)
    expect(archive.status).toBe(403)
    expect(archivedList.status).toBe(403)
    expect(remove.status).toBe(403)
  })
})
