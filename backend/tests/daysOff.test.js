const {
  request,
  app,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createChore,
  logLongAgo,
  fakeClock,
} = require('./helpers')
const { DateTime } = require('luxon')
const { DayOff } = require('../models')

const DAY_MS = 24 * 60 * 60 * 1000

// Days off: /api/days-off, and what they do to the streaks and the points. The expected numbers are
// counted by hand on the calendar.

function markOff(user, from, to = from) {
  return as(user).post('/api/days-off').send({ from, to })
}

async function listOf(user) {
  const res = await as(user).get('/api/days-off')
  return res.body.daysOff
}

async function streakOf(user) {
  const res = await as(user).get('/api/household/streaks')
  return res.body.members.find((member) => member.id === user.id)
}

async function pointsOf(user, query) {
  const res = await as(user).get(`/api/household/points?${query}`)
  return res.body.members.find((member) => member.id === user.id)
}

async function logOn(user, chore, days) {
  for (const day of days) {
    await logLongAgo(user, chore, { doneAt: `${day}T11:00:00Z` })
  }
}

// Wednesday 30 December 2026, 13:00 in Oslo.
beforeEach(() => fakeClock('2026-12-30T12:00:00Z'))
afterEach(() => jest.useRealTimers())

describe('marking days off', () => {
  test('a person marks past days, the household sees them, and nothing else is saved', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const res = await as(member)
      .post('/api/days-off')
      .send({ from: '2026-11-27', to: '2026-11-30', userId: owner.id, reason: 'ill' })

    const entry = { id: res.body.id, userId: member.id, from: '2026-11-27', to: '2026-11-30' }
    expect(res.status).toBe(201)
    expect(res.body).toEqual(entry)
    expect(await listOf(owner)).toEqual([entry])
  })

  test('the same days sent twice are saved once', async () => {
    const user = await newUser()
    const first = await markOff(user, '2026-12-27', '2026-12-30')
    const second = await markOff(user, '2026-12-27', '2026-12-30')

    expect(second.status).toBe(200)
    expect(second.body).toEqual(first.body)
    expect(await listOf(user)).toHaveLength(1)
  })

  test('the same days sent twice at the same moment are saved once', async () => {
    const user = await newUser()
    const answers = await Promise.all([
      markOff(user, '2026-12-27', '2026-12-30'),
      markOff(user, '2026-12-27', '2026-12-30'),
    ])

    expect(answers.map((res) => res.status).sort()).toEqual([200, 201])
    expect(await listOf(user)).toHaveLength(1)
  })

  test('a person changes and deletes their own', async () => {
    const user = await newUser()
    const { body: entry } = await markOff(user, '2026-12-27', '2026-12-30')

    const changed = await as(user).patch(`/api/days-off/${entry.id}`).send({ to: '2026-12-28' })
    expect(changed.status).toBe(200)
    expect(changed.body).toEqual({ ...entry, to: '2026-12-28' })
    expect(await listOf(user)).toEqual([{ ...entry, to: '2026-12-28' }])

    expect((await as(user).delete(`/api/days-off/${entry.id}`)).status).toBe(204)
    expect(await listOf(user)).toEqual([])
    expect((await as(user).delete(`/api/days-off/${entry.id}`)).status).toBe(404)
  })

  test('nobody changes or deletes those of somebody else, not even the owner', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const { body: entry } = await markOff(member, '2026-12-27')

    const change = await as(owner).patch(`/api/days-off/${entry.id}`).send({ from: '2026-12-01' })
    expect(change.status).toBe(404)
    expect((await as(owner).delete(`/api/days-off/${entry.id}`)).status).toBe(404)
    expect(await listOf(member)).toEqual([entry])
  })

  test('another household sees nothing of them', async () => {
    const user = await newUser()
    const stranger = await newUser()
    await markOff(user, '2026-12-27')

    expect(await listOf(stranger)).toEqual([])
  })

  test('needs a login and a household', async () => {
    expect((await request(app).get('/api/days-off')).status).toBe(401)
    expect((await markOff(await newAccount(), '2026-12-27')).status).toBe(403)
  })

  test.each([
    ['no days', {}],
    ['no last day', { from: '2026-12-27' }],
    ['the last day before the first', { from: '2026-12-27', to: '2026-12-26' }],
    ['a day that does not exist', { from: '2026-02-30', to: '2026-03-01' }],
    ['a time', { from: '2026-12-27T10:00:00Z', to: '2026-12-28' }],
    ['a list', { from: ['2026-12-27'], to: '2026-12-28' }],
    ['a day before 2000', { from: '1999-12-31', to: '2000-01-01' }],
    ['more than a year ahead', { from: '2026-12-27', to: '2027-12-31' }],
  ])('refuses %s', async (_what, body) => {
    const user = await newUser()
    const res = await as(user).post('/api/days-off').send(body)

    expect(res.status).toBe(400)
    expect(await listOf(user)).toEqual([])
  })

  test('refuses a day that is off already, also in a change', async () => {
    const user = await newUser()
    await markOff(user, '2026-12-10', '2026-12-12')
    const { body: next } = await markOff(user, '2026-12-13', '2026-12-14')

    expect((await markOff(user, '2026-12-12', '2026-12-20')).status).toBe(409)
    const change = await as(user).patch(`/api/days-off/${next.id}`).send({ from: '2026-12-12' })
    expect(change.status).toBe(409)
    const wrong = await as(user).patch(`/api/days-off/${next.id}`).send({ to: '2026-12-01' })
    expect(wrong.status).toBe(400)
    expect(await listOf(user)).toHaveLength(2)
  })

  test('at most 366 days at a time, also in a change', async () => {
    const user = await newUser()
    // 1 January 2025 to 1 January 2026 is 366 days.
    const { status, body: entry } = await markOff(user, '2025-01-01', '2026-01-01')
    expect(status).toBe(201)

    const longer = await as(user).patch(`/api/days-off/${entry.id}`).send({ to: '2026-01-02' })
    expect(longer.status).toBe(400)
    expect(longer.body.error).toBe(
      'Pick at most 366 days off at a time. For more, save the rest as new days.',
    )
    expect((await markOff(user, '2000-01-01', '2024-12-30')).status).toBe(400)
    expect(await listOf(user)).toEqual([entry])
  })

  test('at most 200 times off for a person, also when the last two come at once', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const first = Date.UTC(2025, 0, 1)
    await DayOff.bulkCreate(
      Array.from({ length: 199 }, (_, index) => {
        const day = new Date(first + index * 2 * DAY_MS).toISOString().slice(0, 10)
        return { userId: member.id, householdId: owner.householdId, firstDay: day, lastDay: day }
      }),
    )

    const answers = await Promise.all([
      markOff(member, '2026-12-01'),
      markOff(member, '2026-12-03'),
    ])

    expect(answers.map((res) => res.status).sort()).toEqual([201, 400])
    const refused = answers.find((res) => res.status === 400)
    expect(refused.body.error).toBe(
      'You have saved time off 200 times, and that is the most. Delete an old one first.',
    )
    // The answer to a second try stays the same, and the others have their own count.
    const saved = answers.find((res) => res.status === 201).body
    expect((await markOff(member, saved.from)).status).toBe(200)
    expect((await markOff(owner, '2026-12-01')).status).toBe(201)
  })
})

describe('what days off do', () => {
  test('the streak waits in them: they neither break it nor add to it', async () => {
    const user = await newUser()
    const dishes = await createChore(user, { name: 'Dishes', basePoints: 2 })
    // 24, 25 and 26 December, off on the 27th and 28th, and again on the 29th: 4 days.
    await logOn(user, dishes, ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-29'])
    expect(await streakOf(user)).toMatchObject({ streak: 1, longest: 3 })

    await markOff(user, '2026-12-27', '2026-12-28')

    const { streak, longest, days } = await streakOf(user)
    expect({ streak, longest }).toEqual({ streak: 4, longest: 4 })
    expect(days).toEqual([
      { day: '2026-12-24', logged: true, off: false },
      { day: '2026-12-25', logged: true, off: false },
      { day: '2026-12-26', logged: true, off: false },
      { day: '2026-12-27', logged: false, off: true },
      { day: '2026-12-28', logged: false, off: true },
      { day: '2026-12-29', logged: true, off: false },
      { day: '2026-12-30', logged: false, off: false },
    ])
  })

  test('a streak goes on while a person is still off, and a log on a day off counts', async () => {
    const user = await newUser()
    const dishes = await createChore(user, { name: 'Dishes', basePoints: 2 })
    await logOn(user, dishes, ['2026-12-25', '2026-12-26', '2026-12-28'])
    await markOff(user, '2026-12-27', '2027-01-03')

    expect(await streakOf(user)).toMatchObject({ streak: 3, longest: 3 })
  })

  test('days off with no log around them are no streak', async () => {
    const user = await newUser()
    await markOff(user, '2026-12-20', '2026-12-30')

    expect(await streakOf(user)).toMatchObject({ streak: 0, longest: 0 })
  })

  test('the points say how many there were in the period, and give nothing for them', async () => {
    const user = await newUser()
    // 29 November to 2 December, 27 December, and 28 December to 2 January. The week starts on the
    // 28th, and last week ends with the 27th.
    await markOff(user, '2026-11-29', '2026-12-02')
    await markOff(user, '2026-12-27', '2027-01-02')

    expect(await pointsOf(user, 'period=day')).toMatchObject({ points: 0, daysOff: 1 })
    expect(await pointsOf(user, 'period=week')).toMatchObject({ points: 0, daysOff: 3 })
    expect(await pointsOf(user, 'period=lastWeek')).toMatchObject({ points: 0, daysOff: 1 })
    expect(await pointsOf(user, 'period=month')).toMatchObject({ points: 0, daysOff: 6 })
    expect(await pointsOf(user, 'period=all')).toMatchObject({ points: 0, daysOff: 8 })
    const range = 'period=range&from=2026-11-30&to=2026-12-01'
    expect(await pointsOf(user, range)).toMatchObject({ points: 0, daysOff: 2 })
  })

  test('27 years off, saved before there was a limit, count in full and hold nothing up', async () => {
    const user = await newUser()
    const dishes = await createChore(user, { name: 'Dishes', basePoints: 2 })
    await logOn(user, dishes, ['2026-12-10', '2026-12-29'])
    const days = { firstDay: '2000-01-01', lastDay: '2026-12-30' }
    const entry = await DayOff.create({ userId: user.id, householdId: user.householdId, ...days })
    const dates = jest.spyOn(DateTime, 'fromISO')

    expect(await listOf(user)).toEqual([
      { id: entry.id, userId: user.id, from: days.firstDay, to: days.lastDay },
    ])
    expect(await streakOf(user)).toMatchObject({ streak: 2, longest: 2 })
    // 27 years with 7 leap days, less 31 December 2026.
    expect(await pointsOf(user, 'period=all')).toMatchObject({ daysOff: 9861 })
    const chart = await as(user).get('/api/stats/chart?period=year')
    const { daysOff } = chart.body.people[0]
    expect(daysOff.reduce((sum, count) => sum + count, 0)).toBe(364)
    // A date for each day off would be thousands of them.
    expect(dates.mock.calls.length).toBeLessThan(1000)
    dates.mockRestore()
  })
})

describe('days off of somebody who goes', () => {
  test('a leave keeps them in that household, and the next one does not see them', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    await markOff(member, '2026-12-27')
    await as(member).post('/api/household/leave').send({})

    expect(await listOf(owner)).toEqual([])
    const nextOwner = await newUser()
    await as(member).post('/api/household/join').send({ inviteCode: nextOwner.inviteCode })
    expect(await listOf(nextOwner)).toEqual([])
    expect(await DayOff.count({ where: { userId: member.id } })).toBe(1)
  })

  test('a deleted account takes them along, also those in an old household', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    await markOff(member, '2026-12-27')
    await as(member).post('/api/household/leave').send({})
    const res = await as(member).delete('/api/auth/me').send({ currentPassword: member.password })

    expect(res.status).toBe(204)
    expect(await DayOff.count({ where: { userId: member.id } })).toBe(0)
  })

  test('the delete of a household takes them along', async () => {
    const user = await newUser()
    await markOff(user, '2026-12-27')
    await as(user).post('/api/household/leave').send({ deletesHousehold: true })

    expect(await DayOff.count({ where: { userId: user.id } })).toBe(0)
  })
})
