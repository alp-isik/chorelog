const { newUser, newMemberOf, as, createTask, complete } = require('./helpers')
const { Task, TaskOption, TaskCompletion } = require('../models')

let admin

// Sequelize won't change createdAt through the model, so this goes
// straight to the table. The connection runs in UTC, like the column.
function pretendLoggedHoursAgo(completion, hours) {
  return TaskCompletion.sequelize.query(
    'UPDATE task_completions SET createdAt = UTC_TIMESTAMP() - INTERVAL ? HOUR WHERE id = ?',
    { replacements: [hours, completion.id] },
  )
}

beforeAll(async () => {
  admin = await newUser('admin')
})

describe('points', () => {
  test('basePoints × priority × quantity', async () => {
    const task = await createTask(admin, {
      name: 'Vacuum',
      basePoints: 10,
      priority: 'high', // × 3
    })

    const res = await complete(admin, task, { quantity: 2 })

    expect(res.status).toBe(201)
    expect(res.body.completion.pointsEarned).toBe(60)
  })

  test("a task with options uses the chosen option's points", async () => {
    const task = await createTask(admin, {
      name: 'Laundry',
      priority: 'medium', // × 2
      hasOptions: true,
      options: [
        { label: 'Wash', points: 5 },
        { label: 'Fold', points: 8 },
      ],
    })

    const res = await complete(admin, task, {
      selectedOptionId: task.options[1].id,
    })

    expect(res.body.completion.option.label).toBe('Fold')
    expect(res.body.completion.pointsEarned).toBe(16)
  })

  test("changing a task's points also changes its past completions", async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Cook', basePoints: 5 })
    await complete(owner, task)

    await as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 8 })
    const res = await as(owner).get('/api/completions')

    expect(res.body.completions[0].pointsEarned).toBe(8)
  })
})

describe('logging a completion', () => {
  test('works with no body: quantity 1, dated now, logged by you', async () => {
    const task = await createTask(admin, { name: 'Bins', basePoints: 2 })

    const res = await as(admin).post(`/api/tasks/${task.id}/complete`)

    expect(res.status).toBe(201)
    expect(res.body.completion.quantity).toBe(1)
    expect(res.body.completion.user.id).toBe(admin.id)
    expect(res.body.completion.user).not.toHaveProperty('passwordHash')
  })

  test('the same task can be logged again straight away', async () => {
    const task = await createTask(admin, { name: 'Meal', basePoints: 3 })

    const first = await complete(admin, task)
    const second = await complete(admin, task)

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)
  })

  test('quantity must be a whole number of at least 1', async () => {
    const task = await createTask(admin, { name: 'Bags', basePoints: 1 })

    for (const quantity of [0, -2, 1.5, 'three']) {
      const res = await complete(admin, task, { quantity })
      expect(res.status).toBe(400)
    }
  })

  test('can be given a past time, which is stored in UTC', async () => {
    const task = await createTask(admin, { name: 'Gym', basePoints: 5 })

    // 20:30 in Oslo in summer is 18:30 UTC.
    const res = await complete(admin, task, {
      completedAt: '2026-09-29T20:30+02:00',
    })

    expect(res.status).toBe(201)
    expect(res.body.completion.completedAt).toBe('2026-09-29T18:30:00.000Z')
  })

  test("can't be given a future time or something that isn't a time", async () => {
    const task = await createTask(admin, { name: 'Gym', basePoints: 5 })

    const future = await complete(admin, task, {
      completedAt: '2099-01-01T00:00:00Z',
    })
    const nonsense = await complete(admin, task, { completedAt: 'banana' })

    expect(future.status).toBe(400)
    expect(nonsense.status).toBe(400)
  })

  test('counts a time a minute ahead as now, for a phone clock that runs ahead', async () => {
    const task = await createTask(admin, { name: 'Gym', basePoints: 5 })
    const before = Date.now()

    const aMinuteAhead = await complete(admin, task, {
      completedAt: new Date(before + 60 * 1000).toISOString(),
    })
    const tenMinutesAhead = await complete(admin, task, {
      completedAt: new Date(before + 10 * 60 * 1000).toISOString(),
    })

    expect(aMinuteAhead.status).toBe(201)
    const stored = new Date(aMinuteAhead.body.completion.completedAt).getTime()
    // MySQL keeps whole seconds.
    expect(stored).toBeGreaterThanOrEqual(Math.floor(before / 1000) * 1000)
    expect(stored).toBeLessThanOrEqual(Date.now())
    expect(tenMinutesAhead.status).toBe(400)
  })

  test('the time must be ISO text with a time zone, on a real day from the year 2000 on', async () => {
    const task = await createTask(admin, { name: 'Dates', basePoints: 1 })

    // 5 would be saved as 1970, "0001-01-01" as 2001. A date alone, or a
    // time without a zone, would be read in the server's time zone.
    const badDates = [
      5,
      '0001-01-01T12:00:00Z',
      '1999-12-31T12:00:00Z',
      '2026-02-31T12:00:00Z',
      [2020, 1],
      '1 May 2026',
      '2026-09-29',
      '2026-09-29T18:30',
      '2026-09-29T24:00Z',
      '2026-09-29T18:60Z',
      '',
      false,
    ]
    for (const completedAt of badDates) {
      const res = await complete(admin, task, { completedAt })
      expect(res.status).toBe(400)
    }

    const withTime = await complete(admin, task, {
      completedAt: '2026-09-29T18:30:00Z',
    })
    expect(withTime.status).toBe(201)
    expect(withTime.body.completion.completedAt).toBe('2026-09-29T18:30:00.000Z')
  })

  test('quantity can be at most 10: for more, log it again', async () => {
    const task = await createTask(admin, { name: 'Bags of 10', basePoints: 1 })

    const ten = await complete(admin, task, { quantity: 10 })
    const eleven = await complete(admin, task, { quantity: 11 })

    expect(ten.status).toBe(201)
    expect(ten.body.completion.quantity).toBe(10)
    expect(eleven.status).toBe(400)
    expect(eleven.body.error).toBe(
      'The amount must be a whole number from 1 to 10. For more, log it again.',
    )
  })

  test('quantity must fit in the database', async () => {
    const task = await createTask(admin, { name: 'Huge', basePoints: 1 })

    for (const quantity of [1e12, 2 ** 31]) {
      const res = await complete(admin, task, { quantity })
      expect(res.status).toBe(400)
    }
  })

  test('a comment over 64 KB is refused', async () => {
    const task = await createTask(admin, { name: 'Chatty', basePoints: 1 })

    const res = await complete(admin, task, { comment: 'y'.repeat(70000) })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('The note is too long (max 64 KB).')
  })

  test('quantity and option id can be sent as text, like a form sends them', async () => {
    const task = await createTask(admin, {
      name: 'Form',
      hasOptions: true,
      options: [{ label: 'Only', points: 4 }],
    })

    const res = await complete(admin, task, {
      selectedOptionId: String(task.options[0].id),
      quantity: '2',
    })
    const badId = await complete(admin, task, {
      selectedOptionId: `${task.options[0].id}abc`,
    })
    const badQuantity = await complete(admin, task, {
      selectedOptionId: task.options[0].id,
      quantity: '2.5',
    })

    expect(res.status).toBe(201)
    expect(res.body.completion.pointsEarned).toBe(8)
    expect(badId.status).toBe(400)
    expect(badQuantity.status).toBe(400)
  })

  test('a task with options needs one of its own options', async () => {
    const task = await createTask(admin, {
      name: 'Workout',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    const otherTask = await createTask(admin, {
      name: 'Other',
      hasOptions: true,
      options: [{ label: 'Elsewhere', points: 1 }],
    })

    const none = await complete(admin, task, {})
    const foreign = await complete(admin, task, {
      selectedOptionId: otherTask.options[0].id,
    })

    expect(none.status).toBe(400)
    expect(foreign.status).toBe(400)
  })

  test('a task that requires a comment rejects a log without one', async () => {
    const task = await createTask(admin, {
      name: 'Other',
      basePoints: 1,
      requiresComment: true,
    })

    const without = await complete(admin, task, {})
    const withComment = await complete(admin, task, { comment: 'Fixed the tap' })

    expect(without.status).toBe(400)
    expect(withComment.status).toBe(201)
    expect(withComment.body.completion.comment).toBe('Fixed the tap')
  })

  test('a blank comment does not count as a comment', async () => {
    const task = await createTask(admin, {
      name: 'Other',
      basePoints: 1,
      requiresComment: true,
    })

    const res = await complete(admin, task, { comment: '   ' })

    expect(res.status).toBe(400)
  })

  test('a comment that is not text is refused', async () => {
    const task = await createTask(admin, { name: 'Dishes', basePoints: 1 })

    const res = await complete(admin, task, { comment: true })

    expect(res.status).toBe(400)
  })

  test("an archived task can't be logged", async () => {
    const task = await createTask(admin, { name: 'Retired', basePoints: 1 })
    await as(admin).patch(`/api/tasks/${task.id}/archive`)

    const res = await complete(admin, task)

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This chore is not on the list any more. Reload the page.')
  })

  test("another group's task can't be logged", async () => {
    const outsider = await newUser('outsider')
    const task = await createTask(admin, { name: 'Ours', basePoints: 1 })

    const res = await complete(outsider, task)

    expect(res.status).toBe(404)
  })

  test('a member can log any task in their group', async () => {
    const member = await newMemberOf(admin)
    const task = await createTask(admin, { name: 'Shared', basePoints: 1 })

    const res = await complete(member, task)

    expect(res.status).toBe(201)
    expect(res.body.completion.user.id).toBe(member.id)
  })
})

// Someone deletes the chore or option at the same moment as the log is made.
// A hook on the model runs the delete at that exact moment, just before or
// just after the log is written.
describe('a chore deleted while it is being logged', () => {
  const GONE = 'This chore or option was just deleted. Reload and try again.'

  async function logWhileDeleting(task, when, deleteIt, body) {
    TaskCompletion.addHook(when, 'deleteAtTheSameMoment', deleteIt)
    try {
      return await complete(admin, task, body)
    } finally {
      TaskCompletion.removeHook(when, 'deleteAtTheSameMoment')
    }
  }

  test('deleted just before the log is written: 404', async () => {
    const task = await createTask(admin, { name: 'Gone before', basePoints: 1 })

    const res = await logWhileDeleting(task, 'beforeCreate', () =>
      Task.destroy({ where: { id: task.id } }),
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
  })

  test('deleted just after the log is written: 404, and the log is gone', async () => {
    const task = await createTask(admin, { name: 'Gone after', basePoints: 1 })

    const res = await logWhileDeleting(task, 'afterCreate', () =>
      Task.destroy({ where: { id: task.id } }),
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
    expect(await TaskCompletion.count({ where: { taskId: task.id } })).toBe(0)
  })

  test('the picked option deleted just before the log is written: 404', async () => {
    const task = await createTask(admin, {
      name: 'Option gone',
      hasOptions: true,
      options: [
        { label: 'Wash', points: 5 },
        { label: 'Fold', points: 8 },
      ],
    })
    const option = task.options[0]

    const res = await logWhileDeleting(
      task,
      'beforeCreate',
      () => TaskOption.destroy({ where: { id: option.id } }),
      { selectedOptionId: option.id },
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
  })
})

describe('listing completions', () => {
  test("shows the whole group's completions, newest chore date first", async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const outsider = await newUser('outsider')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    const theirTask = await createTask(outsider, { name: 'Theirs', basePoints: 1 })
    await complete(owner, task, { completedAt: '2026-09-01T12:00:00Z' })
    await complete(member, task, { completedAt: '2026-09-03T12:00:00Z' })
    await complete(owner, task, { completedAt: '2026-09-02T12:00:00Z' })
    await complete(outsider, theirTask)

    const res = await as(owner).get('/api/completions')

    expect(res.status).toBe(200)
    expect(res.body.completions.map((c) => c.completedAt.slice(0, 10))).toEqual([
      '2026-09-03',
      '2026-09-02',
      '2026-09-01',
    ])
  })

  test('history for one task shows only that task', async () => {
    const owner = await newUser('owner')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    const bins = await createTask(owner, { name: 'Bins', basePoints: 1 })
    await complete(owner, dishes)
    await complete(owner, dishes)
    await complete(owner, bins)

    const res = await as(owner).get(`/api/tasks/${dishes.id}/completions`)

    expect(res.body.completions).toHaveLength(2)
  })

  test("history for another group's task is empty", async () => {
    const outsider = await newUser('outsider')
    const task = await createTask(admin, { name: 'Private', basePoints: 1 })
    await complete(admin, task)

    const res = await as(outsider).get(`/api/tasks/${task.id}/completions`)

    expect(res.body.completions).toHaveLength(0)
  })

  test("a log of someone who deleted their account shows 'Deleted member' and keeps its points", async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2, priority: 'high' })
    await complete(member, task, { quantity: 2 })
    await as(member).delete('/api/auth/me').send({ currentPassword: member.password })

    const all = await as(owner).get('/api/completions')
    const forTask = await as(owner).get(`/api/tasks/${task.id}/completions`)

    // 2 points x 3 (high priority) x 2 times.
    for (const res of [all, forTask]) {
      expect(res.body.completions).toHaveLength(1)
      expect(res.body.completions[0].user).toEqual({ id: member.id, username: 'Deleted member' })
      expect(res.body.completions[0].pointsEarned).toBe(12)
    }
  })

  test('a log of someone who left the household keeps their name', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(member, task)
    await as(member).post('/api/group/leave')

    const res = await as(owner).get('/api/completions')

    expect(res.body.completions).toHaveLength(1)
    expect(res.body.completions[0].user).toEqual({ id: member.id, username: 'Mia' })
  })
})

describe('listing only recent logs with ?days', () => {
  test('returns the logs typed in during the last days, backdated ones too', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Dust', basePoints: 1 })
    const recent = (await complete(owner, task)).body.completion
    const backdated = (await complete(owner, task, { completedAt: '2026-01-05T09:00:00Z' })).body
      .completion
    const old = (await complete(owner, task)).body.completion
    await pretendLoggedHoursAgo(old, 8 * 24)

    const res = await as(owner).get('/api/completions?days=7')

    expect(res.status).toBe(200)
    const ids = res.body.completions.map((completion) => completion.id)
    expect(ids).toEqual([recent.id, backdated.id])
  })

  test('without days, every log comes back', async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, { name: 'Mop', basePoints: 1 })
    const old = (await complete(owner, task)).body.completion
    await pretendLoggedHoursAgo(old, 400 * 24)

    const res = await as(owner).get('/api/completions')

    expect(res.body.completions).toHaveLength(1)
  })

  test.each(['0', '-1', '1.5', 'abc', '367'])('days=%s gives 400', async (days) => {
    const res = await as(admin).get(`/api/completions?days=${days}`)

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('days must be a whole number from 1 to 366.')
  })

  test('days given twice gives 400', async () => {
    const res = await as(admin).get('/api/completions?days=1&days=2')

    expect(res.status).toBe(400)
  })
})

describe('deleting a completion', () => {
  test('you can undo your own log within 24 hours', async () => {
    const task = await createTask(admin, { name: 'Oops', basePoints: 1 })
    const completion = (await complete(admin, task)).body.completion
    await pretendLoggedHoursAgo(completion, 23)

    const res = await as(admin).delete(`/api/completions/${completion.id}`)

    expect(res.status).toBe(200)
  })

  test("a log made more than 24 hours ago can't be deleted", async () => {
    const task = await createTask(admin, { name: 'Old', basePoints: 1 })
    const completion = (await complete(admin, task)).body.completion
    await pretendLoggedHoursAgo(completion, 25)

    const res = await as(admin).delete(`/api/completions/${completion.id}`)

    expect(res.status).toBe(400)
  })

  test('a backdated log can still be undone right after it was typed in', async () => {
    const task = await createTask(admin, { name: 'Late', basePoints: 1 })
    const completion = (await complete(admin, task, { completedAt: '2026-09-01T12:00:00Z' })).body
      .completion

    const res = await as(admin).delete(`/api/completions/${completion.id}`)

    expect(res.status).toBe(200)
  })

  test("a member can't delete someone else's log, but an admin can", async () => {
    const member = await newMemberOf(admin)
    const task = await createTask(admin, { name: 'Shared', basePoints: 1 })
    const adminsLog = (await complete(admin, task)).body.completion
    const membersLog = (await complete(member, task)).body.completion

    const memberTries = await as(member).delete(`/api/completions/${adminsLog.id}`)
    const adminDoes = await as(admin).delete(`/api/completions/${membersLog.id}`)

    expect(memberTries.status).toBe(403)
    expect(adminDoes.status).toBe(200)
  })

  test("another group's log is not found", async () => {
    const outsider = await newUser('outsider')
    const task = await createTask(admin, { name: 'Ours', basePoints: 1 })
    const completion = (await complete(admin, task)).body.completion

    const res = await as(outsider).delete(`/api/completions/${completion.id}`)

    expect(res.status).toBe(404)
  })
})
