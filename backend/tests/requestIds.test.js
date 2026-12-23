// A new log or chore carries a random requestId. When its answer gets lost,
// the app sends the same id again, and the API returns the first record.
const { newUser, newMemberOf, as, createTask, complete } = require('./helpers')
const { Task, TaskOption, TaskCompletion } = require('../models')

const REQUEST_ID = 'a1b2c3d4e5f60718'

let owner
let member

beforeAll(async () => {
  owner = await newUser('owner')
  member = await newMemberOf(owner, 'member')
})

describe('a log sent twice', () => {
  let task

  beforeEach(async () => {
    task = await createTask(owner, { name: 'Dishes', basePoints: 2 })
  })

  function countLogs() {
    return TaskCompletion.count({ where: { taskId: task.id } })
  }

  test('with the same id is one log, and the second answer is the first log', async () => {
    const first = await complete(owner, task, { requestId: REQUEST_ID, comment: 'Done' })
    const second = await complete(owner, task, { requestId: REQUEST_ID, comment: 'Done' })

    expect(second.status).toBe(201)
    expect(second.body).toEqual(first.body)
    expect(await countLogs()).toBe(1)
  })

  test('at the same moment is one log', async () => {
    const tries = await Promise.all(
      Array.from({ length: 5 }, () => complete(owner, task, { requestId: REQUEST_ID })),
    )

    expect(tries.map((res) => res.status)).toEqual([201, 201, 201, 201, 201])
    expect(new Set(tries.map((res) => res.body.completion.id)).size).toBe(1)
    expect(await countLogs()).toBe(1)
  })

  test('with another id, or with none, is two logs', async () => {
    await complete(owner, task, { requestId: REQUEST_ID })
    await complete(owner, task, { requestId: `${REQUEST_ID}-2` })
    await complete(owner, task)
    await complete(owner, task)

    expect(await countLogs()).toBe(4)
  })

  test('still gives the first log after the chore was archived', async () => {
    const first = await complete(owner, task, { requestId: REQUEST_ID })
    await as(owner).patch(`/api/tasks/${task.id}/archive`)

    const second = await complete(owner, task, { requestId: REQUEST_ID })

    expect(second.status).toBe(201)
    expect(second.body.completion.id).toBe(first.body.completion.id)
  })

  test("with someone else's id makes your own log, and never shows theirs", async () => {
    await complete(owner, task, { requestId: REQUEST_ID, comment: 'Private' })

    const res = await complete(member, task, { requestId: REQUEST_ID })

    expect(res.body.completion.user.id).toBe(member.id)
    expect(res.body.completion.comment).toBeNull()
    expect(await countLogs()).toBe(2)
  })

  test('never reaches a log from a household the person left', async () => {
    const guest = await newMemberOf(owner, 'guest')
    await complete(guest, task, { requestId: REQUEST_ID })
    await as(guest).post('/api/group/leave')
    await as(guest).post('/api/group').send({ name: 'Own home', timeZone: 'UTC' })

    const res = await complete(guest, task, { requestId: REQUEST_ID })

    expect(res.status).toBe(404)
  })

  test('refuses an id that is not a short random text', async () => {
    const wrongIds = ['short', 'x'.repeat(65), 'with a space', 12345678, ['a1b2c3d4'], {}]
    for (const requestId of wrongIds) {
      const res = await complete(owner, task, { requestId })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('requestId must be 8 to 64 letters, digits, - or _.')
    }
    expect(await countLogs()).toBe(0)
  })

  test('can be asked for by its id, as the answer to the log was', async () => {
    const logged = await complete(owner, task, { requestId: REQUEST_ID, quantity: 2 })

    const res = await as(owner).get(`/api/tasks/${task.id}/complete/${REQUEST_ID}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual(logged.body)
  })

  test('is null when it was never saved, or is of someone else or of another chore', async () => {
    const other = await createTask(owner, { name: 'Vacuum', basePoints: 2 })
    await complete(owner, task, { requestId: REQUEST_ID })

    const answers = [
      await as(owner).get(`/api/tasks/${task.id}/complete/never-saved`),
      await as(member).get(`/api/tasks/${task.id}/complete/${REQUEST_ID}`),
      await as(owner).get(`/api/tasks/${other.id}/complete/${REQUEST_ID}`),
    ]

    for (const res of answers) {
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ completion: null, sameDay: null })
    }
  })

  test('is null for a log of a household the person left', async () => {
    const guest = await newMemberOf(owner, 'guest')
    await complete(guest, task, { requestId: REQUEST_ID })
    await as(guest).post('/api/group/leave')
    await as(guest).post('/api/group').send({ name: 'Own home', timeZone: 'UTC' })

    const res = await as(guest).get(`/api/tasks/${task.id}/complete/${REQUEST_ID}`)

    expect(res.body.completion).toBeNull()
  })

  test('no answer holds the id', async () => {
    const logged = await complete(owner, task, { requestId: REQUEST_ID })
    const list = await as(owner).get('/api/completions')

    expect(JSON.stringify([logged.body, list.body])).not.toContain('requestId')
  })
})

describe('a new chore sent twice', () => {
  const CHORE = {
    name: 'Clean the fridge',
    hasOptions: true,
    options: [
      { label: 'Shelves', points: 3 },
      { label: 'All of it', points: 6 },
    ],
    requestId: REQUEST_ID,
  }

  test('with the same id is one chore, also at the same moment', async () => {
    const tries = await Promise.all(
      Array.from({ length: 4 }, () => as(owner).post('/api/tasks').send(CHORE)),
    )
    const later = await as(owner).post('/api/tasks').send(CHORE)

    const taskId = later.body.task.id
    expect([...tries, later].map((res) => [res.status, res.body.task.id])).toEqual(
      Array(5).fill([201, taskId]),
    )
    expect(later.body.task.options.map((option) => option.label)).toEqual(['Shelves', 'All of it'])
    expect(JSON.stringify(later.body)).not.toContain('requestId')
    expect(await Task.count({ where: { name: CHORE.name, groupId: owner.groupId } })).toBe(1)
    expect(await TaskOption.count({ where: { taskId } })).toBe(2)
  })

  test('with the same id from another household is their own chore', async () => {
    const stranger = await newUser('stranger')
    const ours = await as(owner).post('/api/tasks').send(CHORE)

    const theirs = await as(stranger).post('/api/tasks').send(CHORE)

    expect(theirs.status).toBe(201)
    expect(theirs.body.task.id).not.toBe(ours.body.task.id)
  })

  test('with no id is two chores, as before', async () => {
    const { requestId: _, ...chore } = { ...CHORE, name: 'No id' }
    await as(owner).post('/api/tasks').send(chore)
    await as(owner).post('/api/tasks').send(chore)

    expect(await Task.count({ where: { name: 'No id' } })).toBe(2)
  })

  test('refuses a wrong id', async () => {
    const res = await as(owner)
      .post('/api/tasks')
      .send({ ...CHORE, requestId: 'short' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('requestId must be 8 to 64 letters, digits, - or _.')
  })
})

// The app sends only the fields a person changed: two admins with the same
// chore open each keep their change.
test('two people who each change one field of a chore keep both changes', async () => {
  const task = await createTask(owner, { name: 'Windows', basePoints: 2 })

  await as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 8 })
  const res = await as(owner).patch(`/api/tasks/${task.id}`).send({ priority: 'high' })

  expect(res.body.task).toMatchObject({ basePoints: 8, priority: 'high' })
})
