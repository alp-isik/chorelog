// GET /api/stats/chores/:taskId: the numbers of one chore.

const { DateTime } = require('luxon')
const {
  request,
  app,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createTask,
  complete,
  completeLongAgo,
  fakeClock,
} = require('./helpers')

// Noon in Oslo, some days ago: the household's time zone in these tests.
function noonDaysAgo(days) {
  return DateTime.now().setZone('Europe/Oslo').minus({ days }).set({ hour: 12 }).toISO()
}

// "2026-12-18", some days ago in Oslo.
function dayKey(days) {
  return DateTime.now().setZone('Europe/Oslo').minus({ days }).toISODate()
}

describe('the numbers of one chore', () => {
  test('counts the times per person and option in a range, an amount of 3 as 3', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dinner = await createTask(owner, {
      name: 'Make dinner',
      hasOptions: true,
      options: [
        { label: 'Pasta', points: 2 },
        { label: 'Soup', points: 2 },
        { label: 'Tacos', points: 2 },
      ],
    })
    const [pasta, soup, tacos] = dinner.options
    // 3 and 4 November: Mia Pasta 3 and Tacos 1, Leo Tacos 4. Soup only before, and Pasta
    // once more after it.
    const logs = [
      [owner, { selectedOptionId: pasta.id, quantity: 3, completedAt: '2026-11-03T18:00:00Z' }],
      [owner, { selectedOptionId: tacos.id, completedAt: '2026-11-04T18:00:00Z' }],
      [member, { selectedOptionId: tacos.id, quantity: 4, completedAt: '2026-11-04T19:00:00Z' }],
      [member, { selectedOptionId: soup.id, completedAt: '2026-11-02T18:00:00Z' }],
      [owner, { selectedOptionId: pasta.id, completedAt: '2026-11-06T18:00:00Z' }],
    ]
    for (const [user, body] of logs) {
      await completeLongAgo(user, dinner, body)
    }

    const res = await as(member).get(
      `/api/stats/chores/${dinner.id}?period=range&from=2026-11-03&to=2026-11-04`,
    )

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      chore: { id: dinner.id, name: 'Make dinner', isActive: true, category: null },
      period: 'range',
      since: '2026-11-02T23:00:00.000Z',
      until: '2026-11-04T23:00:00.000Z',
      timeZone: 'Europe/Oslo',
      times: 8,
    })
    expect(res.body.people).toEqual([
      {
        id: owner.id,
        username: 'Mia',
        isMember: true,
        color: 'blue',
        lastLoggedAt: '2026-11-06T18:00:00.000Z',
        times: 4,
      },
      {
        id: member.id,
        username: 'Leo',
        isMember: true,
        color: 'green',
        lastLoggedAt: '2026-11-04T19:00:00.000Z',
        times: 4,
      },
    ])
    expect(res.body.options).toEqual([
      {
        id: tacos.id,
        label: 'Tacos',
        times: 5,
        people: [
          { id: owner.id, times: 1 },
          { id: member.id, times: 4 },
        ],
        lastLoggedAt: '2026-11-04T19:00:00.000Z',
      },
      {
        id: pasta.id,
        label: 'Pasta',
        times: 3,
        people: [{ id: owner.id, times: 3 }],
        // Ever, also after the range.
        lastLoggedAt: '2026-11-06T18:00:00.000Z',
      },
    ])
  })

  test('lists the last 10 days, today last, with each person who did it', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(owner, dishes, { completedAt: noonDaysAgo(1), quantity: 2 })
    await complete(owner, dishes, { completedAt: noonDaysAgo(1) })
    await complete(member, dishes, { completedAt: noonDaysAgo(1) })
    await complete(member, dishes, { completedAt: noonDaysAgo(9) })
    await complete(member, dishes, { completedAt: noonDaysAgo(10) }) // too long ago

    const res = await as(owner).get(`/api/stats/chores/${dishes.id}`)

    expect(res.body.days.map((day) => day.day)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(dayKey))
    expect(res.body.days.filter((day) => day.people.length > 0)).toEqual([
      { day: dayKey(9), people: [{ id: member.id, times: 1 }] },
      {
        day: dayKey(1),
        people: [
          { id: owner.id, times: 3 },
          { id: member.id, times: 1 },
        ],
      },
    ])
  })

  test("a day starts at midnight in the household's time zone", async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const midnight = DateTime.now().setZone('Europe/Oslo').minus({ days: 2 }).startOf('day')
    await complete(owner, dishes, { completedAt: midnight.toUTC().toISO() })
    await complete(owner, dishes, {
      completedAt: midnight.minus({ seconds: 1 }).toUTC().toISO(),
    })

    const res = await as(owner).get(`/api/stats/chores/${dishes.id}`)

    const done = res.body.days.filter((day) => day.people.length > 0)
    expect(done.map((day) => day.day)).toEqual([dayKey(3), dayKey(2)])
  })

  test('the first of the 10 days is whole, also when today has no midnight', async () => {
    // Friday 24 April 2026 in Cairo starts at 01:00: the clocks skip the hour after midnight.
    fakeClock('2026-04-24T10:00:00Z')
    try {
      const owner = await newUser('Mia')
      await as(owner).patch('/api/group').send({ timeZone: 'Africa/Cairo' })
      const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
      await complete(owner, dishes, { completedAt: '2026-04-15T00:30:00+02:00' })

      const res = await as(owner).get(`/api/stats/chores/${dishes.id}`)

      expect(res.body.days[0]).toEqual({ day: '2026-04-15', people: [{ id: owner.id, times: 1 }] })
    } finally {
      jest.useRealTimers()
    }
  })

  test('shows a person who never did it, and a chore with no logs', async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })

    const res = await as(owner).get(`/api/stats/chores/${dishes.id}?period=all`)

    expect(res.body).toMatchObject({ times: 0, options: [], since: null })
    expect(res.body.people).toEqual([
      {
        id: owner.id,
        username: 'Mia',
        isMember: true,
        color: 'blue',
        lastLoggedAt: null,
        times: 0,
      },
    ])
    expect(res.body.days).toHaveLength(10)
  })

  test('keeps the logs of people who left or deleted their account, after the members', async () => {
    const owner = await newUser('Mia')
    const leaver = await newMemberOf(owner, 'Leo')
    const deleted = await newMemberOf(owner, 'Sam')
    const member = await newMemberOf(owner, 'Ada')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(leaver, dishes, {})
    await complete(deleted, dishes, { quantity: 2 })
    await as(leaver).post('/api/group/leave')
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })

    const res = await as(owner).get(`/api/stats/chores/${dishes.id}?period=all`)

    const summary = res.body.people.map(({ id, username, isMember, color, times }) => [
      id,
      username,
      isMember,
      color,
      times,
    ])
    expect(summary).toEqual([
      [owner.id, 'Mia', true, 'blue', 0],
      [member.id, 'Ada', true, 'orange', 0],
      [leaver.id, 'Leo', false, null, 1],
      [deleted.id, 'Deleted member', false, null, 2],
    ])
  })

  test('says who picked a name, also someone who left, and leaves out a log without one', async () => {
    const owner = await newUser('Mia')
    const leaver = await newMemberOf(owner, 'Leo')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      membersAddOptions: true,
      options: [{ label: 'Push', points: 0 }],
    })
    const [push] = gym.options
    await complete(owner, gym, { selectedOptionId: push.id })
    await complete(leaver, gym, { selectedOptionId: push.id, quantity: 2 })
    await complete(leaver, gym, {})
    await as(leaver).post('/api/group/leave')

    const res = await as(owner).get(`/api/stats/chores/${gym.id}?period=all`)

    expect(res.body.times).toBe(4)
    expect(res.body.people.map(({ id, times }) => ({ id, times }))).toEqual([
      { id: owner.id, times: 1 },
      { id: leaver.id, times: 3 },
    ])
    expect(res.body.options).toEqual([
      {
        id: push.id,
        label: 'Push',
        times: 3,
        people: [
          { id: owner.id, times: 1 },
          { id: leaver.id, times: 2 },
        ],
        lastLoggedAt: expect.any(String),
      },
    ])
  })

  test('shows an archived chore, with its category', async () => {
    const owner = await newUser('Mia')
    const created = await as(owner).post('/api/categories').send({ name: 'Kitchen' })
    const { category } = created.body
    const dishes = await createTask(owner, {
      name: 'Dishes',
      basePoints: 2,
      categoryId: category.id,
    })
    await complete(owner, dishes, {})
    await as(owner).patch(`/api/tasks/${dishes.id}/archive`)

    const res = await as(owner).get(`/api/stats/chores/${dishes.id}`)

    expect(res.body.chore).toEqual({
      id: dishes.id,
      name: 'Dishes',
      isActive: false,
      category: { id: category.id, name: 'Kitchen', picture: null },
    })
    expect(res.body.times).toBe(1)
  })

  test("another household's chore is not found", async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const theirs = await createTask(stranger, { name: 'Dishes', basePoints: 2 })
    await complete(stranger, theirs, {})

    const res = await as(owner).get(`/api/stats/chores/${theirs.id}`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'This chore is gone already.' })
  })

  test('refuses a wrong id and a wrong period', async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })

    const wrongId = await as(owner).get('/api/stats/chores/4abc')
    const wrongPeriod = await as(owner).get(`/api/stats/chores/${dishes.id}?period=last-week`)

    expect(wrongId.status).toBe(400)
    expect(wrongPeriod.status).toBe(400)
    expect(wrongPeriod.body.error).toBe(
      'period must be day, week, lastWeek, month, lastMonth, year, all or range.',
    )
  })

  test('needs a login and a household', async () => {
    const loner = await newAccount()

    const noLogin = await request(app).get('/api/stats/chores/1')
    const noHousehold = await as(loner).get('/api/stats/chores/1')

    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})
