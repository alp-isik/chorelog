const { sequelize, TaskCompletion } = require('../models')
const { newUser, newMemberOf, as, createTask, complete } = require('./helpers')

let admin

beforeAll(async () => {
  admin = await newUser('admin')
})

// A "Muscle workout" task with Push, Pull and Legs.
async function createGymTask(user) {
  const res = await as(user)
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
  const [push, pull, legs] = res.body.task.options
  return { task: res.body.task, push, pull, legs }
}

async function optionsOf(user, taskId) {
  const res = await as(user).get('/api/tasks')
  return res.body.tasks.find((t) => t.id === taskId).options
}

describe('adding an option', () => {
  test('adds it after the existing ones', async () => {
    const { task } = await createGymTask(admin)

    const res = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Core', points: 4 })
    const options = await optionsOf(admin, task.id)

    expect(res.status).toBe(201)
    expect(options.map((o) => o.label)).toEqual(['Push', 'Pull', 'Legs', 'Core'])
  })

  test('needs a label, and points of 0 or more', async () => {
    const { task } = await createGymTask(admin)

    const noLabel = await as(admin).post(`/api/tasks/${task.id}/options`).send({ points: 3 })
    const negative = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Bad', points: -3 })

    expect(noLabel.status).toBe(400)
    expect(negative.status).toBe(400)
  })

  test('a label over 255 characters or points too big for the database are refused', async () => {
    const { task } = await createGymTask(admin)

    const longLabel = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'x'.repeat(256), points: 1 })
    const bigPoints = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Big', points: 1e12 })

    expect(longLabel.status).toBe(400)
    expect(longLabel.body.error).toBe('Option name can be at most 255 characters.')
    expect(bigPoints.status).toBe(400)
    expect(bigPoints.body.error).toBe('Option points must be a whole number from 0 to 100.')
  })

  test('points can be at most 100, to keep the points fair', async () => {
    const { task, legs } = await createGymTask(admin)

    const top = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Marathon', points: 100 })
    const tooMany = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Ultra', points: 101 })
    const raised = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${legs.id}`)
      .send({ points: 101 })
    const created = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Too much',
        hasOptions: true,
        options: [{ label: 'Big', points: 101 }],
      })

    const message = 'Option points must be a whole number from 0 to 100.'
    expect(top.status).toBe(201)
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error).toBe(message)
    expect(raised.status).toBe(400)
    expect(raised.body.error).toBe(message)
    expect(created.status).toBe(400)
    expect(created.body.error).toBe(message)
  })

  test('a list as points, or a label of only spaces, is refused', async () => {
    const { task } = await createGymTask(admin)
    const add = (body) => as(admin).post(`/api/tasks/${task.id}/options`).send(body)

    const listPoints = await add({ label: 'Core', points: [7] })
    const blankLabel = await add({ label: '   ', points: 7 })

    expect(listPoints.status).toBe(400)
    expect(blankLabel.status).toBe(400)
    expect(blankLabel.body.error).toBe("Option name can't be blank.")
  })

  test('the first name gives a chore without a list one, and its past logs keep their points', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const gym = await createTask(owner, { name: 'Gym time', basePoints: 5 })
    await complete(member, gym, {})

    const added = await as(member).post(`/api/tasks/${gym.id}/options`).send({ label: 'Legs' })
    const picked = await complete(member, gym, { selectedOptionId: added.body.option.id })
    const without = await complete(member, gym, {})
    const task = (await as(owner).get('/api/tasks')).body.tasks[0]
    const logs = (await as(owner).get('/api/completions')).body.completions

    expect(added.status).toBe(201)
    expect(added.body.option).toMatchObject({ label: 'Legs', points: 5, followsPoints: true })
    expect(task).toMatchObject({ hasOptions: true, membersAddOptions: true, basePoints: 5 })
    expect([picked.status, without.status]).toEqual([201, 201])
    expect(logs.map((log) => log.pointsEarned)).toEqual([5, 5, 5])
  })

  test('a member starts a list only on a chore that the app has ideas for, an admin on every one', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const addTo = async (user, name) => {
      const task = await createTask(owner, { name, basePoints: 2 })
      return as(user).post(`/api/tasks/${task.id}/options`).send({ label: 'Quick' })
    }

    for (const name of ['Gym time', 'Lage frokost', 'Pack the lunch']) {
      expect((await addTo(member, name)).status).toBe(201)
    }
    for (const name of ['Vacuum', 'Gymnastics', 'Make dinner']) {
      const res = await addTo(member, name)
      expect(res.status).toBe(403)
      expect(res.body.error).toBe('Only an admin can start a list on this chore.')
    }
    expect((await addTo(owner, 'Vacuum')).status).toBe(201)
    const vacuum = (await as(owner).get('/api/tasks')).body.tasks.filter(
      (task) => task.name === 'Vacuum',
    )
    expect(vacuum.map((task) => task.hasOptions)).toEqual([false, true])
  })

  test('a member adds to an open list that is empty', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const open = { name: 'Vacuum', hasOptions: true, membersAddOptions: true, options: [] }
    const task = await createTask(owner, open)

    const res = await as(member).post(`/api/tasks/${task.id}/options`).send({ label: 'Upstairs' })

    expect(res.status).toBe(201)
  })

  describe('and a name that was a mistake', () => {
    // "Vacuum" got one name, by the owner.
    async function withOneName() {
      const owner = await newUser('owner')
      const member = await newMemberOf(owner)
      const vacuum = await createTask(owner, { name: 'Vacuum', basePoints: 4 })
      const path = `/api/tasks/${vacuum.id}/options`
      const add = (user, label) => as(user).post(path).send({ label })
      const { option } = (await add(owner, 'Vaccum')).body
      const remove = () => as(owner).delete(`${path}/${option.id}`)
      const read = async () => (await as(owner).get('/api/tasks')).body.tasks[0]
      return { owner, member, vacuum, option, add, remove, read }
    }

    test('that was never logged leaves no list, so the chore logs with one tap again', async () => {
      const { member, vacuum, option, remove, read } = await withOneName()

      expect((await remove()).status).toBe(200)
      const plain = await complete(member, vacuum, {})
      // A phone that still shows the name does not log it as something else.
      const oldPhone = await complete(member, vacuum, { selectedOptionId: option.id })

      expect(await read()).toMatchObject({ hasOptions: false, membersAddOptions: false })
      expect(plain.body.completion).toMatchObject({ option: null, pointsEarned: 4 })
      expect(oldPhone.status).toBe(400)
      expect(oldPhone.body.error).toBe('That one is not on the list of this chore.')
    })

    test('that was logged too is gone in the same way after that log is taken back', async () => {
      const { member, vacuum, option, remove, read } = await withOneName()
      const log = await complete(member, vacuum, { selectedOptionId: option.id })

      await as(member).delete(`/api/completions/${log.body.completion.id}`)
      await remove()

      expect(await read()).toMatchObject({ hasOptions: false, options: [] })
    })

    test('with a log keeps the list and the log', async () => {
      const { owner, member, vacuum, option, remove, read } = await withOneName()
      await complete(member, vacuum, { selectedOptionId: option.id })

      await remove()

      expect(await read()).toMatchObject({ hasOptions: true, membersAddOptions: true })
      const [log] = (await as(owner).get('/api/completions')).body.completions
      expect(log).toMatchObject({ option: { label: 'Vaccum' }, pointsEarned: 4 })
    })

    test('removed at the moment someone adds a good one leaves the good one', async () => {
      for (let i = 0; i < 5; i += 1) {
        const { owner, add, remove, read } = await withOneName()

        const results = await Promise.all([remove(), add(owner, 'Upstairs')])

        expect(results.map((res) => res.status)).toEqual([200, 201])
        const task = await read()
        expect(task).toMatchObject({ hasOptions: true, membersAddOptions: true })
        expect(task.options.map((option) => option.label)).toEqual(['Upstairs'])
      }
    })
  })

  test("is not possible on another group's task", async () => {
    const outsider = await newUser('outsider')
    const { task } = await createGymTask(admin)

    const res = await as(outsider)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Hacked', points: 1 })

    expect(res.status).toBe(404)
  })
})

describe('changing an option', () => {
  test('label and points can be changed', async () => {
    const { task, legs } = await createGymTask(admin)

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${legs.id}`)
      .send({ label: 'Leg day', points: 7 })

    expect(res.status).toBe(200)
    expect(res.body.option).toMatchObject({ label: 'Leg day', points: 7 })
  })

  test('the option must belong to the task in the address', async () => {
    const first = await createGymTask(admin)
    const second = await createGymTask(admin)

    const res = await as(admin)
      .patch(`/api/tasks/${first.task.id}/options/${second.legs.id}`)
      .send({ label: 'Wrong task' })

    expect(res.status).toBe(404)
  })
})

describe('option names', () => {
  // Compared trimmed and without case: "Push" and " push " are the same.
  test('a second option with the same name is refused', async () => {
    const { task } = await createGymTask(admin)

    const res = await as(admin)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: ' push ', points: 4 })
    const options = await optionsOf(admin, task.id)

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"push" is on the list already.')
    expect(options.map((o) => o.label)).toEqual(['Push', 'Pull', 'Legs'])
  })

  test("a new chore can't have two options with the same name", async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({
        name: 'Twice',
        hasOptions: true,
        options: [
          { label: 'Push', points: 5 },
          { label: 'PUSH ', points: 6 },
        ],
      })
    const tasks = await as(admin).get('/api/tasks')

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"PUSH" is on the list already.')
    expect(tasks.body.tasks.some((t) => t.name === 'Twice')).toBe(false)
  })

  test("an option can't be renamed to another option's name, only to its own in other case", async () => {
    const { task, pull, legs } = await createGymTask(admin)
    const rename = (option, label) =>
      as(admin).patch(`/api/tasks/${task.id}/options/${option.id}`).send({ label })

    const toOther = await rename(legs, 'pull')
    const ownCase = await rename(pull, 'PULL')

    expect(toOther.status).toBe(400)
    expect(toOther.body.error).toBe('"pull" is on the list already.')
    expect(ownCase.status).toBe(200)
    expect(ownCase.body.option.label).toBe('PULL')
  })

  test('to add the name of an archived option brings it back, with its logs', async () => {
    const { task, legs } = await createGymTask(admin)
    await as(admin).post(`/api/tasks/${task.id}/complete`).send({ selectedOptionId: legs.id })
    await as(admin).delete(`/api/tasks/${task.id}/options/${legs.id}`)

    const res = await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: ' legs ' })
    const options = await optionsOf(admin, task.id)

    expect(res.status).toBe(201)
    expect(res.body.option).toMatchObject({ id: legs.id, label: 'Legs', points: 5, isActive: true })
    expect(options.map((o) => o.label)).toEqual(['Push', 'Pull', 'Legs'])
  })

  test('nobody can add a name to an archived chore, and it can be added after "Bring back"', async () => {
    const task = await createTask(admin, { name: 'Gym', basePoints: 1 })
    const member = await newMemberOf(admin)
    const addName = (user) =>
      as(user).post(`/api/tasks/${task.id}/options`).send({ label: 'Upstairs' })
    await as(admin).patch(`/api/tasks/${task.id}/archive`)

    for (const user of [admin, member]) {
      const res = await addName(user)
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('This chore is not on the list any more.')
    }
    await as(admin).patch(`/api/tasks/${task.id}/reactivate`)

    expect(await optionsOf(admin, task.id)).toEqual([])
    expect((await addName(member)).status).toBe(201)
  })

  test("an option can't be renamed to the name of an archived one", async () => {
    const { task, pull, legs } = await createGymTask(admin)
    await as(admin).post(`/api/tasks/${task.id}/complete`).send({ selectedOptionId: legs.id })
    await as(admin).delete(`/api/tasks/${task.id}/options/${legs.id}`)

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${pull.id}`)
      .send({ label: 'legs' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"Legs" was removed from this list. Add it again to get it back.')
  })

  test('two adds of the same name at the same moment save one', async () => {
    const { task } = await createGymTask(admin)

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Core', points: 4 }),
      ),
    )
    const options = await optionsOf(admin, task.id)

    expect(results.map((r) => r.status).sort()).toEqual([201, 400, 400])
    expect(options.filter((o) => o.label === 'Core')).toHaveLength(1)
  })

  test('the same name on two different chores is fine', async () => {
    await createGymTask(admin)
    const second = await createGymTask(admin)

    expect(second.task.options.map((o) => o.label)).toEqual(['Push', 'Pull', 'Legs'])
  })
})

describe('removing an option', () => {
  test('an option that was never logged is really deleted', async () => {
    const { task, legs } = await createGymTask(admin)

    const res = await as(admin).delete(`/api/tasks/${task.id}/options/${legs.id}`)
    const options = await optionsOf(admin, task.id)

    expect(res.status).toBe(200)
    expect(options.map((o) => o.label)).toEqual(['Push', 'Pull'])
  })

  test('an option that has been logged is archived, and its history is kept', async () => {
    const owner = await newUser('owner')
    const { task, legs } = await createGymTask(owner)
    await as(owner).post(`/api/tasks/${task.id}/complete`).send({ selectedOptionId: legs.id })

    const res = await as(owner).delete(`/api/tasks/${task.id}/options/${legs.id}`)
    const options = await optionsOf(owner, task.id)
    const completions = await as(owner).get('/api/completions')

    expect(res.status).toBe(200)
    expect(res.body.option.isActive).toBe(false)
    expect(options.find((o) => o.id === legs.id).isActive).toBe(false)
    expect(completions.body.completions[0].option.label).toBe('Legs')
    expect(completions.body.completions[0].pointsEarned).toBe(5)
  })

  test("an archived option can't be picked for a new log", async () => {
    const { task, legs } = await createGymTask(admin)
    await as(admin).post(`/api/tasks/${task.id}/complete`).send({ selectedOptionId: legs.id })
    await as(admin).delete(`/api/tasks/${task.id}/options/${legs.id}`)

    const res = await as(admin)
      .post(`/api/tasks/${task.id}/complete`)
      .send({ selectedOptionId: legs.id })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"Legs" is archived. Pick another one.')
  })

  test('an archived option can be brought back', async () => {
    const { task, legs } = await createGymTask(admin)
    await as(admin).post(`/api/tasks/${task.id}/complete`).send({ selectedOptionId: legs.id })
    await as(admin).delete(`/api/tasks/${task.id}/options/${legs.id}`)

    const restore = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${legs.id}`)
      .send({ isActive: true })
    const log = await as(admin)
      .post(`/api/tasks/${task.id}/complete`)
      .send({ selectedOptionId: legs.id })

    expect(restore.body.option.isActive).toBe(true)
    expect(log.status).toBe(201)
  })

  test("the last active option can't be removed", async () => {
    const task = (
      await as(admin)
        .post('/api/tasks')
        .send({
          name: 'One option',
          hasOptions: true,
          options: [{ label: 'Only', points: 1 }],
        })
    ).body.task

    const res = await as(admin).delete(`/api/tasks/${task.id}/options/${task.options[0].id}`)

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('The list needs at least one name, unless everyone can add to it.')
  })

  test('two deletes at the same time still leave one active option', async () => {
    const task = (
      await as(admin)
        .post('/api/tasks')
        .send({
          name: 'Two options',
          hasOptions: true,
          options: [
            { label: 'A', points: 1 },
            { label: 'B', points: 2 },
          ],
        })
    ).body.task

    const results = await Promise.all(
      task.options.map((option) => as(admin).delete(`/api/tasks/${task.id}/options/${option.id}`)),
    )
    const options = await optionsOf(admin, task.id)

    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
    expect(options.filter((o) => o.isActive)).toHaveLength(1)
  })

  test('an option whose first log is saved at the same moment is archived, not deleted', async () => {
    const { task, push } = await createGymTask(admin)
    const log = await sequelize.transaction()
    await TaskCompletion.create(
      { taskId: task.id, userId: admin.id, selectedOptionId: push.id, quantity: 1 },
      { transaction: log },
    )

    // The delete waits for the log, which is not saved yet.
    const removal = as(admin)
      .delete(`/api/tasks/${task.id}/options/${push.id}`)
      .then((res) => res)
    await new Promise((resolve) => setTimeout(resolve, 300))
    await log.commit()

    expect((await removal).body.option).toMatchObject({ label: 'Push', isActive: false })
  })

  test("an option can't be archived through the update route", async () => {
    const { task, legs } = await createGymTask(admin)

    const asFalse = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${legs.id}`)
      .send({ isActive: false })
    const asText = await as(admin)
      .patch(`/api/tasks/${task.id}/options/${legs.id}`)
      .send({ isActive: 'true' })
    const options = await optionsOf(admin, task.id)

    expect(asFalse.status).toBe(400)
    expect(asText.status).toBe(400)
    expect(options.find((o) => o.id === legs.id).isActive).toBe(true)
  })
})

describe('a member adding an option', () => {
  // "Make dinner", where anyone may add a dish. A new dish is worth 2.
  async function createMealTask(user) {
    const res = await as(user)
      .post('/api/tasks')
      .send({
        name: 'Make dinner',
        hasOptions: true,
        membersAddOptions: true,
        basePoints: 2,
        options: [{ label: 'Pasta bolognese', points: 3 }],
      })
    return res.body.task
  }

  test('can add one to a chore that allows it, at the chore points', async () => {
    const member = await newMemberOf(admin)
    const task = await createMealTask(admin)

    const res = await as(member).post(`/api/tasks/${task.id}/options`).send({ label: 'Taco' })
    const options = await optionsOf(member, task.id)

    expect(res.status).toBe(201)
    expect(res.body.option).toMatchObject({ label: 'Taco', points: 2, isActive: true })
    expect(options.map((o) => o.label)).toEqual(['Pasta bolognese', 'Taco'])
  })

  test("can't set the points", async () => {
    const member = await newMemberOf(admin)
    const task = await createMealTask(admin)

    const res = await as(member)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Lobster', points: 100 })

    expect(res.status).toBe(403)
    expect(res.body.error).toBe('Only an admin can set the points of an option.')
    expect(await optionsOf(member, task.id)).toHaveLength(1)
  })

  test("can't add one to a chore that does not allow it", async () => {
    const member = await newMemberOf(admin)
    const { task } = await createGymTask(admin)

    const res = await as(member).post(`/api/tasks/${task.id}/options`).send({ label: 'Core' })

    expect(res.status).toBe(403)
    expect(res.body.error).toBe('Only an admin can add to this list.')
  })

  test('gets the same name check as an admin', async () => {
    const member = await newMemberOf(admin)
    const task = await createMealTask(admin)

    const res = await as(member)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: ' pasta BOLOGNESE ' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('"pasta BOLOGNESE" is on the list already.')
  })

  test("can't change or remove options, also on a chore that allows adding", async () => {
    const member = await newMemberOf(admin)
    const task = await createMealTask(admin)
    const [pasta] = task.options

    const change = await as(member)
      .patch(`/api/tasks/${task.id}/options/${pasta.id}`)
      .send({ label: 'Nope' })
    const remove = await as(member).delete(`/api/tasks/${task.id}/options/${pasta.id}`)

    expect(change.status).toBe(403)
    expect(remove.status).toBe(403)
  })

  test("an admin's option without points gets the chore points too", async () => {
    const task = await createMealTask(admin)

    const res = await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Soup' })

    expect(res.status).toBe(201)
    expect(res.body.option.points).toBe(2)
  })
})

test("a member can't add, change or remove options on a chore that does not allow adding", async () => {
  const member = await newMemberOf(admin)
  const { task, legs } = await createGymTask(admin)

  const add = await as(member)
    .post(`/api/tasks/${task.id}/options`)
    .send({ label: 'Nope', points: 1 })
  const change = await as(member)
    .patch(`/api/tasks/${task.id}/options/${legs.id}`)
    .send({ label: 'Nope' })
  const remove = await as(member).delete(`/api/tasks/${task.id}/options/${legs.id}`)

  expect(add.status).toBe(403)
  expect(change.status).toBe(403)
  expect(remove.status).toBe(403)
})

describe('a chore where members add options, with none yet', () => {
  // "Make dinner" as the ready-made lists make it: no dishes, each new one worth 2.
  async function createEmptyMealTask(user) {
    const res = await as(user).post('/api/tasks').send({
      name: 'Make dinner',
      hasOptions: true,
      membersAddOptions: true,
      basePoints: 2,
      priority: 'medium',
      options: [],
    })
    return res
  }

  test('can be made with no options', async () => {
    const res = await createEmptyMealTask(admin)

    expect(res.status).toBe(201)
    expect(res.body.task).toMatchObject({ hasOptions: true, membersAddOptions: true, options: [] })
  })

  test('can be logged without an option, at the chore points, also when it has some', async () => {
    const member = await newMemberOf(admin)
    const task = (await createEmptyMealTask(admin)).body.task
    const path = `/api/tasks/${task.id}/complete`

    const first = await as(member).post(path).send({ quantity: 3 })
    // A dish worth 5 does not change what a log without a dish is worth.
    await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Lasagne', points: 5 })
    const later = await as(member).post(path).send({ selectedOptionId: null })

    // 2 points x medium (2) x 3, then x 1.
    expect(first.status).toBe(201)
    expect(first.body.completion).toMatchObject({ option: null, pointsEarned: 12 })
    expect(later.status).toBe(201)
    expect(later.body.completion).toMatchObject({ option: null, pointsEarned: 4 })
  })

  test('refuses a pick that is not on its list, like other chores', async () => {
    const task = (await createEmptyMealTask(admin)).body.task
    const other = await createGymTask(admin)
    const path = `/api/tasks/${task.id}/complete`

    for (const selectedOptionId of [other.legs.id, 999999, 'tacos']) {
      const res = await as(admin).post(path).send({ selectedOptionId })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('That one is not on the list of this chore.')
    }
    for (const selectedOptionId of ['', 0, false]) {
      const res = await as(admin).post(path).send({ selectedOptionId })
      expect(res.status).toBe(400)
    }
  })

  test('its logs without an option count everywhere, also after adding is turned off', async () => {
    const owner = await newUser('Mia')
    const task = (await createEmptyMealTask(owner)).body.task
    const path = `/api/tasks/${task.id}/complete`
    const added = await as(owner)
      .post(`/api/tasks/${task.id}/options`)
      .send({ label: 'Tacos', points: 3 })
    // Tacos once: 3 x medium (2) = 6. No dish, 2 times: 2 x 2 x 2 = 8.
    await as(owner).post(path).send({ selectedOptionId: added.body.option.id })
    await as(owner).post(path).send({ quantity: 2 })
    await as(owner).patch(`/api/tasks/${task.id}`).send({ membersAddOptions: false })

    const points = await as(owner).get('/api/group/points')
    const stats = await as(owner).get('/api/stats')
    const chore = await as(owner).get(`/api/stats/chores/${task.id}`)
    const logs = await as(owner).get(`/api/tasks/${task.id}/completions`)
    const refused = await as(owner).post(path).send({})

    expect(points.body.members[0].points).toBe(14)
    expect(stats.body.chores).toEqual([expect.objectContaining({ name: 'Make dinner', times: 3 })])
    expect(chore.body.times).toBe(3)
    expect(chore.body.people).toEqual([expect.objectContaining({ username: 'Mia', times: 3 })])
    expect(chore.body.options).toEqual([expect.objectContaining({ label: 'Tacos', times: 1 })])
    expect(logs.body.completions.map((log) => log.pointsEarned).sort()).toEqual([6, 8])
    expect(refused.body.error).toBe('Pick which one you did.')
  })

  test('a member adds the first option and logs it, at the chore points', async () => {
    const member = await newMemberOf(admin)
    const task = (await createEmptyMealTask(admin)).body.task

    const added = await as(member).post(`/api/tasks/${task.id}/options`).send({ label: 'Tacos' })
    const logged = await as(member)
      .post(`/api/tasks/${task.id}/complete`)
      .send({ selectedOptionId: added.body.option.id })

    expect(added.status).toBe(201)
    expect(logged.status).toBe(201)
    // 2 points x medium (2).
    expect(logged.body.completion.pointsEarned).toBe(4)
    expect((await optionsOf(member, task.id)).map((o) => o.label)).toEqual(['Tacos'])
  })

  test('its last option can be removed: it is back to none', async () => {
    const task = (await createEmptyMealTask(admin)).body.task
    const added = await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Soup' })

    const res = await as(admin).delete(`/api/tasks/${task.id}/options/${added.body.option.id}`)

    expect(res.status).toBe(200)
    expect(await optionsOf(admin, task.id)).toEqual([])
  })

  test("members adding can't be turned off while it has no active option", async () => {
    const task = (await createEmptyMealTask(admin)).body.task

    const off = await as(admin).patch(`/api/tasks/${task.id}`).send({ membersAddOptions: false })
    await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Soup' })
    const offWithOne = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ membersAddOptions: false })

    expect(off.status).toBe(400)
    expect(off.body.error).toBe('The list needs at least one name, unless everyone can add to it.')
    expect(offWithOne.status).toBe(200)
    expect(offWithOne.body.task.membersAddOptions).toBe(false)
  })

  test('turning it off while the last option is removed never leaves a list with no names', async () => {
    // Several tries: the two requests meet in another order each time.
    for (let i = 0; i < 10; i += 1) {
      const task = (await createEmptyMealTask(admin)).body.task
      const added = await as(admin).post(`/api/tasks/${task.id}/options`).send({ label: 'Soup' })

      const results = await Promise.all([
        as(admin).patch(`/api/tasks/${task.id}`).send({ membersAddOptions: false }),
        as(admin).delete(`/api/tasks/${task.id}/options/${added.body.option.id}`),
      ])

      // Fixed first: the remove is refused. Removed first: there is no list any more.
      const after = (await as(admin).get('/api/tasks')).body.tasks.find((t) => t.id === task.id)
      expect(results[0].status).toBe(200)
      expect(results[1].status).toBe(after.hasOptions ? 400 : 200)
      expect(after).toMatchObject({ membersAddOptions: false })
      expect(after.options).toHaveLength(after.hasOptions ? 1 : 0)
    }
  })

  test('a chore without members adding still needs one option', async () => {
    const res = await as(admin)
      .post('/api/tasks')
      .send({ name: 'Empty', hasOptions: true, membersAddOptions: false, options: [] })

    expect(res.status).toBe(400)
  })
})
