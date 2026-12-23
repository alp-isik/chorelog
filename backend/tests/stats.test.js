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

const DAY = 24 * 60 * 60 * 1000

const MINUTE = 60 * 1000

function daysAgo(days) {
  return new Date(Date.now() - days * DAY).toISOString()
}

// The same moment a year ago, a minute earlier: in the year before, up to
// the same moment (not in the first minute of a year).
function aYearAgo() {
  const date = new Date(Date.now() - MINUTE)
  date.setFullYear(date.getFullYear() - 1)
  return date.toISOString()
}

describe('stats: how often each chore was done', () => {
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
    await completeLongAgo(owner, dishes, { completedAt: daysAgo(400) })
    await complete(owner, dinner, { selectedOptionId: pasta.id })
    await completeLongAgo(member, dinner, { selectedOptionId: pasta.id, completedAt: daysAgo(400) })
    await completeLongAgo(owner, dinner, { selectedOptionId: tacos.id, completedAt: daysAgo(400) })

    const res = await as(owner).get('/api/stats?period=all')

    expect(res.status).toBe(200)
    expect(res.body.previous).toBeNull()
    expect(res.body.timeZone).toBe('Europe/Oslo')
    expect(res.body.chores).toEqual([
      {
        id: dishes.id,
        name: 'Dishes',
        times: 5,
        people: [
          { id: owner.id, times: 1 },
          { id: member.id, times: 4 },
        ],
      },
      {
        id: dinner.id,
        name: 'Make dinner',
        times: 3,
        people: [
          { id: owner.id, times: 2 },
          { id: member.id, times: 1 },
        ],
      },
    ])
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
        times: 4,
        people: [
          { id: owner.id, times: 3 },
          { id: member.id, times: 1 },
        ],
      },
      { id: dishes.id, name: 'Dishes', times: 3, people: [{ id: member.id, times: 3 }] },
    ])
    expect(res.body.previous.times).toBe(12)
  })

  test('this year compares with the year before up to the same moment', async () => {
    const owner = await newUser('Mia')
    const dinner = await createTask(owner, { name: 'Make dinner', basePoints: 2 })
    await complete(owner, dinner, { quantity: 2 })
    await completeLongAgo(owner, dinner, { completedAt: aYearAgo() })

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
    const owner = await newUser('Mia')
    const trash = await createTask(owner, { name: 'Take out the trash', basePoints: 1 })
    await complete(owner, trash, {})
    // 2 minutes before the same moment last week: counted (not in the first
    // 2 minutes of a Monday). 2 minutes after it: not counted.
    await complete(owner, trash, {
      completedAt: new Date(Date.now() - 7 * DAY - 2 * MINUTE).toISOString(),
    })
    await complete(owner, trash, {
      completedAt: new Date(Date.now() - 7 * DAY + 2 * MINUTE).toISOString(),
    })

    const res = await as(owner).get('/api/stats')

    expect(res.body.period).toBe('week')
    const sevenDaysAgo = new Date(Date.now() - 7 * DAY).getTime()
    // The same time of day: a clock change in between makes it 1 hour off.
    expect(Math.abs(new Date(res.body.previous.until).getTime() - sevenDaysAgo)).toBeLessThan(
      61 * MINUTE,
    )
    expect(res.body.previous.times).toBe(1)
    expect(res.body.chores).toEqual([
      expect.objectContaining({ name: 'Take out the trash', times: 1 }),
    ])
  })

  describe('today', () => {
    afterEach(() => jest.useRealTimers())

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
    const owner = await newUser('Mia')
    const sheets = await createTask(owner, { name: 'Change the sheets', basePoints: 3 })
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(owner, dishes, {})
    await completeLongAgo(owner, sheets, { completedAt: daysAgo(400) })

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
    expect(res.body.chores).toEqual([{ id: dishes.id, name: 'Dishes', times: 3, people }])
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
      '/api/stats?period=last-week',
      '/api/stats?period=range&from=2026-11-05&to=2026-11-03',
      '/api/stats?period=range&from=2026-02-30&to=2026-03-01',
      '/api/stats?period=range&from=2026-13-01&to=2026-13-05',
    ]
    for (const path of paths) {
      const res = await as(owner).get(path)
      expect(res.status).toBe(400)
    }
    const wrong = await as(owner).get('/api/stats?period=last-week')
    expect(wrong.body.error).toBe('period must be day, week, month, year, all or range.')
  })

  test('needs a login and a household', async () => {
    const loner = await newAccount()

    const noLogin = await request(app).get('/api/stats')
    const noHousehold = await as(loner).get('/api/stats')

    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})
