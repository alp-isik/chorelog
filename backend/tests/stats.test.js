const {
  request,
  app,
  newAccount,
  newUser,
  newMemberOf,
  as,
  IN_NO_ROOM,
  createTask,
  complete,
  completeLongAgo,
  fakeClock,
} = require('./helpers')

// A day in the year before, for the logs of long ago.
const LAST_YEAR = '2025-11-24T12:00:00Z'

describe('stats: how often each chore was done', () => {
  // For the tests that stop the clock.
  afterEach(() => jest.useRealTimers())

  test('counts each chore and who did it, most first, with no period before for all time', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const dinner = await createTask(owner, {
      name: 'Make dinner',
      hasOptions: true,
      options: [
        { label: 'Pasta', points: 2 },
        { label: 'Tacos', points: 2 },
      ],
    })
    const [pasta, tacos] = dinner.options

    // All time: Dishes 5 times (Leo 1 + 3, Mia 1), dinner 3 times (Pasta 2, Tacos 1).
    await complete(member, dishes, {})
    await complete(member, dishes, { quantity: 3 })
    await completeLongAgo(owner, dishes, { completedAt: LAST_YEAR })
    await complete(owner, dinner, { selectedOptionId: pasta.id })
    await completeLongAgo(member, dinner, { selectedOptionId: pasta.id, completedAt: LAST_YEAR })
    await completeLongAgo(owner, dinner, { selectedOptionId: tacos.id, completedAt: LAST_YEAR })

    const res = await as(owner).get('/api/stats?period=all')

    expect(res.status).toBe(200)
    expect(res.body.previous).toBeNull()
    expect(res.body.timeZone).toBe('Europe/Oslo')
    expect(res.body.chores).toEqual([
      {
        id: dishes.id,
        name: 'Dishes',
        ...IN_NO_ROOM,
        times: 5,
        people: [
          { id: owner.id, times: 1 },
          { id: member.id, times: 4 },
        ],
      },
      {
        id: dinner.id,
        name: 'Make dinner',
        ...IN_NO_ROOM,
        times: 3,
        people: [
          { id: owner.id, times: 2 },
          { id: member.id, times: 1 },
        ],
      },
    ])
  })

  test('a dog walk with an amount of 2 is 2 on every page that counts', async () => {
    const owner = await newUser('Ole')
    const dog = await createTask(owner, { name: 'Walk the dog', basePoints: 2 })
    await complete(owner, dog, { quantity: 2 })
    const get = async (path) => (await as(owner).get(path)).body

    const chart = await get('/api/stats/chart?period=month')
    const howOften = await get('/api/stats?period=month')
    const page = await get(`/api/stats/chores/${dog.id}?period=month`)
    const { tasks } = await get('/api/tasks')

    expect(chart.people[0].times.reduce((sum, times) => sum + times, 0)).toBe(2)
    expect(howOften.chores[0].times).toBe(2)
    expect(page.times).toBe(2)
    expect(page.people[0].times).toBe(2)
    expect(page.days.at(-1).people).toEqual([{ id: owner.id, times: 2 }])
    expect(tasks[0].peopleToday[0].times).toBe(2)
  })

  test('a log with an amount of 3 counts as 3, also in the period before', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const dinner = await createTask(owner, {
      name: 'Make dinner',
      hasOptions: true,
      options: [
        { label: 'Tacos', points: 2 },
        { label: 'Pasta', points: 2 },
      ],
    })
    const [tacos, pasta] = dinner.options
    const before = '2026-11-02T12:00:00+01:00'
    const during = '2026-11-03T12:00:00+01:00'
    // Dinner in 2 logs: Pasta 3 by Mia, Tacos 1 by Leo. Before: Pasta 2.
    await completeLongAgo(owner, dinner, {
      selectedOptionId: pasta.id,
      quantity: 3,
      completedAt: during,
    })
    await completeLongAgo(member, dinner, { selectedOptionId: tacos.id, completedAt: during })
    await completeLongAgo(owner, dinner, {
      selectedOptionId: pasta.id,
      quantity: 2,
      completedAt: before,
    })
    // Dishes in 3 logs of 1. Before: 10.
    await completeLongAgo(member, dishes, { completedAt: during })
    await completeLongAgo(member, dishes, { completedAt: during })
    await completeLongAgo(member, dishes, { completedAt: during })
    await completeLongAgo(member, dishes, { quantity: 10, completedAt: before })

    const res = await as(owner).get('/api/stats?period=range&from=2026-11-03&to=2026-11-04')

    expect(res.body.chores).toEqual([
      {
        id: dinner.id,
        name: 'Make dinner',
        ...IN_NO_ROOM,
        times: 4,
        people: [
          { id: owner.id, times: 3 },
          { id: member.id, times: 1 },
        ],
      },
      {
        id: dishes.id,
        name: 'Dishes',
        ...IN_NO_ROOM,
        times: 3,
        people: [{ id: member.id, times: 3 }],
      },
    ])
    expect(res.body.previous.times).toBe(12)
  })

  test('this year compares with the year before up to the same moment', async () => {
    fakeClock('2026-12-08T09:00:00Z')
    const owner = await newUser('Mia')
    const dinner = await createTask(owner, { name: 'Make dinner', basePoints: 2 })
    await complete(owner, dinner, { quantity: 2 })
    await completeLongAgo(owner, dinner, { completedAt: '2025-12-08T08:59:00Z' }) // in
    await completeLongAgo(owner, dinner, { completedAt: '2025-12-08T09:01:00Z' }) // out

    const res = await as(owner).get('/api/stats?period=year')

    expect(res.body.chores).toEqual([expect.objectContaining({ name: 'Make dinner', times: 2 })])
    expect(res.body.previous.times).toBe(1)
  })

  test('a range of days compares with as many days just before it', async () => {
    const owner = await newUser('Mia')
    const vacuum = await createTask(owner, { name: 'Vacuum', basePoints: 2 })
    // The household is in Oslo (UTC+1 in November).
    await completeLongAgo(owner, vacuum, { completedAt: '2026-11-01T12:00:00+01:00' }) // before, out
    await completeLongAgo(owner, vacuum, { completedAt: '2026-11-02T12:00:00+01:00' }) // before: in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-11-03T00:30:00+01:00' }) // in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-11-04T23:59:00+01:00' }) // in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-11-05T00:00:00+01:00' }) // after, out

    // 3 to 4 November: the 2 days before are 1 and 2 November.
    const res = await as(owner).get('/api/stats?period=range&from=2026-11-03&to=2026-11-04')

    expect(res.status).toBe(200)
    expect(res.body.since).toBe('2026-11-02T23:00:00.000Z')
    expect(res.body.until).toBe('2026-11-04T23:00:00.000Z')
    expect(res.body.previous).toEqual({
      since: '2026-10-31T23:00:00.000Z',
      until: '2026-11-02T23:00:00.000Z',
      times: 2,
    })
    expect(res.body.chores).toEqual([expect.objectContaining({ name: 'Vacuum', times: 2 })])
  })

  test('a range after a clock change still compares with whole days', async () => {
    const owner = await newUser('Mia')
    const vacuum = await createTask(owner, { name: 'Vacuum', basePoints: 2 })
    // In Oslo, 29 March 2026 has 23 hours. The 7 days before 30 March start on 23 March.
    await completeLongAgo(owner, vacuum, { completedAt: '2026-03-22T23:30:00+01:00' }) // before, out
    await completeLongAgo(owner, vacuum, { completedAt: '2026-03-23T00:30:00+01:00' }) // before: in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-03-30T12:00:00+02:00' }) // in

    const res = await as(owner).get('/api/stats?period=range&from=2026-03-30&to=2026-04-05')

    expect(res.body.previous).toEqual({
      since: '2026-03-22T23:00:00.000Z',
      until: '2026-03-29T22:00:00.000Z',
      times: 1,
    })
  })

  test('a day that has no midnight ends where the next one starts', async () => {
    const owner = await newUser('Mia')
    await as(owner).patch('/api/group').send({ timeZone: 'Africa/Cairo' })
    const vacuum = await createTask(owner, { name: 'Vacuum', basePoints: 2 })
    // In Cairo, Friday 24 April 2026 starts at 01:00: the clocks skip the hour after midnight.
    await completeLongAgo(owner, vacuum, { completedAt: '2026-04-23T00:30:00+02:00' }) // before: in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-04-24T01:00:00+03:00' }) // in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-04-25T00:30:00+03:00' }) // after, out

    const res = await as(owner).get('/api/stats?period=range&from=2026-04-24&to=2026-04-24')

    expect(res.body.since).toBe('2026-04-23T22:00:00.000Z')
    expect(res.body.until).toBe('2026-04-24T21:00:00.000Z')
    expect(res.body.chores).toEqual([expect.objectContaining({ name: 'Vacuum', times: 1 })])
    expect(res.body.previous).toEqual({
      since: '2026-04-22T22:00:00.000Z',
      until: '2026-04-23T22:00:00.000Z',
      times: 1,
    })
  })

  test('the period before a range ends where the range starts, also when no midnight follows it', async () => {
    const owner = await newUser('Mia')
    await as(owner).patch('/api/group').send({ timeZone: 'Africa/Cairo' })
    const vacuum = await createTask(owner, { name: 'Vacuum', basePoints: 2 })
    // In Cairo, the day after this range starts at 01:00: the clocks skip the hour after midnight.
    await completeLongAgo(owner, vacuum, { completedAt: '2026-04-22T12:00:00+02:00' }) // before: in
    await completeLongAgo(owner, vacuum, { completedAt: '2026-04-23T00:30:00+02:00' }) // in

    const res = await as(owner).get('/api/stats?period=range&from=2026-04-23&to=2026-04-23')

    expect(res.body.chores).toEqual([expect.objectContaining({ name: 'Vacuum', times: 1 })])
    expect(res.body.previous).toEqual({
      since: '2026-04-21T22:00:00.000Z',
      until: '2026-04-22T22:00:00.000Z',
      times: 1,
    })
  })

  test('compares nothing while the household has no log before the period', async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const theirs = await createTask(stranger, { name: 'Dishes', basePoints: 2 })
    await completeLongAgo(owner, dishes, { completedAt: '2026-11-03T12:00:00+01:00' })
    await completeLongAgo(stranger, theirs, { completedAt: '2026-11-02T12:00:00+01:00' })
    const path = '/api/stats?period=range&from=2026-11-03&to=2026-11-04'

    const first = await as(owner).get(path)
    // A log long before counts too: the days just before can be empty.
    await completeLongAgo(owner, dishes, { completedAt: '2026-09-01T12:00:00+02:00' })
    const later = await as(owner).get(path)

    expect(first.body.previous).toBeNull()
    expect(first.body.chores).toEqual([expect.objectContaining({ name: 'Dishes', times: 1 })])
    expect(later.body.previous.times).toBe(0)
    expect(later.body.chores).toEqual([expect.objectContaining({ name: 'Dishes', times: 1 })])
  })

  test('this week compares with last week up to the same moment', async () => {
    // Tuesday 8 December 2026, 10:00 in Oslo (UTC+1).
    fakeClock('2026-12-08T09:00:00Z')
    const owner = await newUser('Mia')
    const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
    await complete(owner, trash, {})
    await complete(owner, trash, { completedAt: '2026-12-01T08:59:00Z' }) // before: in
    await complete(owner, trash, { completedAt: '2026-12-01T09:01:00Z' }) // before, out

    const res = await as(owner).get('/api/stats')

    expect(res.body.period).toBe('week')
    expect(res.body.previous).toEqual({
      since: '2026-11-29T23:00:00.000Z',
      until: '2026-12-01T09:00:00.000Z',
      times: 1,
    })
    expect(res.body.chores).toEqual([
      expect.objectContaining({ name: 'Take out the trash', times: 1 }),
    ])
  })

  test('last week is Monday to Sunday, also over New Year, and compares with all of the week before', async () => {
    // Tuesday 5 January 2027, 10:00 in Oslo (UTC+1). Last week: 28 December to 3 January.
    fakeClock('2027-01-05T09:00:00Z')
    const owner = await newUser('Mia')
    const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
    await complete(owner, trash, { completedAt: '2027-01-03T23:00:00Z' }) // Monday 00:00: this week
    await complete(owner, trash, { completedAt: '2027-01-03T22:59:00Z' }) // Sunday 23:59
    await complete(owner, trash, { completedAt: '2026-12-31T23:30:00Z' }) // 1 January
    await complete(owner, trash, { completedAt: '2026-12-27T23:00:00Z' }) // Monday 00:00
    await complete(owner, trash, { completedAt: '2026-12-27T22:59:00Z' }) // the week before

    const res = await as(owner).get('/api/stats?period=lastWeek')
    const points = await as(owner).get('/api/group/points?period=lastWeek')

    const days = { since: '2026-12-27T23:00:00.000Z', until: '2027-01-03T23:00:00.000Z' }
    expect(res.body).toMatchObject({ period: 'lastWeek', ...days })
    expect(res.body.chores).toEqual([
      expect.objectContaining({ name: 'Take out the trash', times: 3 }),
    ])
    expect(res.body.previous).toEqual({
      since: '2026-12-20T23:00:00.000Z',
      until: '2026-12-27T23:00:00.000Z',
      times: 1,
    })
    expect(points.body).toMatchObject({ period: 'lastWeek', ...days })
    expect(points.body.members[0].points).toBe(3)
  })

  test('last week starts and ends at midnight of the household, also when the clocks change', async () => {
    // Wednesday 28 October 2026 in Oslo. The clocks went back on Sunday the 25th.
    fakeClock('2026-10-28T09:00:00Z')
    const owner = await newUser('Mia')

    const res = await as(owner).get('/api/stats?period=lastWeek')

    expect(res.body.since).toBe('2026-10-18T22:00:00.000Z')
    expect(res.body.until).toBe('2026-10-25T23:00:00.000Z')
  })

  test('last month is the whole month before this one, also in January, and compares with all of the one before', async () => {
    // 00:30 on Friday 1 January 2027 in Oslo (UTC+1). In UTC it is still December.
    fakeClock('2026-12-31T23:30:00Z')
    const owner = await newUser('Mia')
    const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
    await complete(owner, trash, { completedAt: '2026-12-31T23:00:00Z' }) // 1 January: this month
    await complete(owner, trash, { completedAt: '2026-12-31T22:59:00Z' }) // 31 December, 23:59
    await completeLongAgo(owner, trash, { completedAt: '2026-11-30T23:00:00Z' }) // 1 December, 00:00
    await completeLongAgo(owner, trash, { completedAt: '2026-11-30T22:59:00Z' }) // November

    const res = await as(owner).get('/api/stats?period=lastMonth')
    const points = await as(owner).get('/api/group/points?period=lastMonth')

    const days = { since: '2026-11-30T23:00:00.000Z', until: '2026-12-31T23:00:00.000Z' }
    expect(res.body).toMatchObject({ period: 'lastMonth', ...days })
    expect(res.body.chores).toEqual([
      expect.objectContaining({ name: 'Take out the trash', times: 2 }),
    ])
    expect(res.body.previous).toEqual({
      since: '2026-10-31T23:00:00.000Z',
      until: '2026-11-30T23:00:00.000Z',
      times: 1,
    })
    expect(points.body).toMatchObject({ period: 'lastMonth', ...days })
    expect(points.body.members[0].points).toBe(2)
  })

  test('last month starts and ends at midnight of the household, also when the clocks change', async () => {
    // Wednesday 31 March 2027 in Oslo has no 31 February to go back to. Then 1 April: the clocks
    // went forward on 28 March.
    fakeClock('2027-03-31T09:00:00Z')
    const owner = await newUser('Mia')
    const february = (await as(owner).get('/api/stats?period=lastMonth')).body
    fakeClock('2027-04-01T09:00:00Z')
    const march = (await as(owner).get('/api/stats?period=lastMonth')).body

    expect(february).toMatchObject({
      since: '2027-01-31T23:00:00.000Z',
      until: '2027-02-28T23:00:00.000Z',
    })
    expect(march).toMatchObject({
      since: '2027-02-28T23:00:00.000Z',
      until: '2027-03-31T22:00:00.000Z',
    })
  })

  describe('today', () => {
    test("starts at midnight in the household's time zone, and compares with yesterday up to the same time", async () => {
      // 00:05 on Saturday 16 January 2027 in Oslo (UTC+1). In UTC it is 23:05 on the 15th.
      fakeClock('2027-01-15T23:05:00Z')
      const owner = await newUser('Mia')
      const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
      const logs = [
        '2027-01-15T23:00:00Z', // 00:00 Saturday: today
        '2027-01-15T22:59:00Z', // 23:59 Friday: yesterday, after 00:05
        '2027-01-14T23:04:00Z', // 00:04 Friday: yesterday, before 00:05
        '2027-01-14T23:06:00Z', // 00:06 Friday: yesterday, after 00:05
      ]
      for (const completedAt of logs) {
        await complete(owner, trash, { completedAt })
      }

      const oslo = await as(owner).get('/api/stats?period=day')
      await as(owner).patch('/api/group').send({ timeZone: 'UTC' })
      const utc = await as(owner).get('/api/stats?period=day')

      expect(oslo.status).toBe(200)
      expect(oslo.body).toMatchObject({
        period: 'day',
        since: '2027-01-15T23:00:00.000Z',
        until: null,
        previous: {
          since: '2027-01-14T23:00:00.000Z',
          until: '2027-01-14T23:05:00.000Z',
          times: 1,
        },
        chores: [expect.objectContaining({ name: 'Take out the trash', times: 1 })],
      })
      // In UTC it is 23:05 on Friday: today has the 22:59 and 23:00 logs, and
      // yesterday up to 23:05 has the 23:04 log.
      expect(utc.body).toMatchObject({
        since: '2027-01-15T00:00:00.000Z',
        previous: {
          since: '2027-01-14T00:00:00.000Z',
          until: '2027-01-14T23:05:00.000Z',
          times: 1,
        },
        chores: [expect.objectContaining({ name: 'Take out the trash', times: 2 })],
      })
    })

    test('compares with yesterday by the clock on the day the clocks go forward', async () => {
      // 12:00 on Monday 29 March 2027 in Oslo (UTC+2). The Sunday before had 23
      // hours: at 02:00 the clocks went to 03:00.
      fakeClock('2027-03-29T10:00:00Z')
      const owner = await newUser('Mia')
      const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
      // 00:30 on Sunday (UTC+1): in the part of yesterday up to 12:00.
      await complete(owner, trash, { completedAt: '2027-03-27T23:30:00Z' })

      const res = await as(owner).get('/api/stats?period=day')

      expect(res.body.since).toBe('2027-03-28T22:00:00.000Z')
      // From 00:00 (UTC+1) to 12:00 (UTC+2) on Sunday: 11 hours, not 24 hours back.
      expect(res.body.previous).toEqual({
        since: '2027-03-27T23:00:00.000Z',
        until: '2027-03-28T10:00:00.000Z',
        times: 1,
      })
    })
  })

  test('counts a chore logged only in the period before in its total, not in the list', async () => {
    fakeClock('2026-12-08T09:00:00Z')
    const owner = await newUser('Mia')
    const sheets = await createTask(owner, { name: 'Change the sheets', basePoints: 3 })
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(owner, dishes, {})
    await completeLongAgo(owner, sheets, { completedAt: LAST_YEAR })

    const res = await as(owner).get('/api/stats?period=year')

    expect(res.body.chores).toEqual([expect.objectContaining({ name: 'Dishes', times: 1 })])
    expect(res.body.previous.times).toBe(1)
  })

  test('still counts a person who left and a deleted account', async () => {
    const owner = await newUser('Mia')
    const leaver = await newMemberOf(owner, 'Leo')
    const deleted = await newMemberOf(owner, 'Sam')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(leaver, dishes, { quantity: 2 })
    await complete(deleted, dishes, {})
    await as(leaver).post('/api/group/leave')
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })

    const res = await as(owner).get('/api/stats?period=all')

    const people = [
      { id: leaver.id, times: 2 },
      { id: deleted.id, times: 1 },
    ]
    expect(res.body.chores).toEqual([
      { id: dishes.id, name: 'Dishes', ...IN_NO_ROOM, times: 3, people },
    ])
  })

  test("never counts another household's logs", async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const ours = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const theirs = await createTask(stranger, { name: 'Dishes', basePoints: 2 })
    await complete(owner, ours, {})
    await complete(stranger, theirs, {})
    await complete(stranger, theirs, {})

    const res = await as(owner).get('/api/stats?period=all')

    expect(res.body.chores).toHaveLength(1)
    expect(res.body.chores[0]).toMatchObject({ id: ours.id, times: 1 })
  })

  test('says so when nothing was logged', async () => {
    const owner = await newUser()

    const res = await as(owner).get('/api/stats?period=month')

    expect(res.status).toBe(200)
    expect(res.body.chores).toEqual([])
  })

  test('refuses an unknown period and a wrong range', async () => {
    const owner = await newUser()

    const paths = [
      '/api/stats?period=nextWeek',
      '/api/stats?period=range&from=2026-11-05&to=2026-11-03',
      '/api/stats?period=range&from=2026-02-30&to=2026-03-01',
      '/api/stats?period=range&from=2026-13-01&to=2026-13-05',
    ]
    for (const path of paths) {
      const res = await as(owner).get(path)
      expect(res.status).toBe(400)
    }
    const wrong = await as(owner).get('/api/stats?period=nextWeek')
    expect(wrong.body.error).toBe(
      'period must be day, week, lastWeek, month, lastMonth, year, all or range.',
    )
  })

  test('needs a login and a household', async () => {
    const loner = await newAccount()

    const noLogin = await request(app).get('/api/stats')
    const noHousehold = await as(loner).get('/api/stats')

    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})
