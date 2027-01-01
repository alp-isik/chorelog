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
const { DateTime } = require('luxon')
const { TaskCompletion } = require('../models')
const { countTimes } = require('../services/countTimes')
const { householdDay } = require('../services/householdDays')

// The streaks of the household: GET /api/group/streaks. The expected numbers are counted by
// hand on the calendar.

async function streakOf(user, person = user) {
  const res = await as(user).get('/api/group/streaks')
  return res.body.members.find((member) => member.id === person.id)
}

async function logAt(user, task, moments) {
  for (const completedAt of moments) {
    await completeLongAgo(user, task, { completedAt })
  }
}

describe('streaks: days in a row with a log', () => {
  // Tuesday 8 December 2026, 10:00 in Oslo (UTC+1).
  beforeEach(() => fakeClock('2026-12-08T09:00:00Z'))
  afterEach(() => jest.useRealTimers())

  test('gives everyone their streak, their longest one and their last 7 days', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    // Mia: 6, 7 and 8 December, twice on the 7th. Before: 28 November to 1 December, 4 days.
    await logAt(owner, dishes, [
      '2026-12-08T08:00:00Z',
      '2026-12-07T18:00:00Z',
      '2026-12-07T19:00:00Z',
      '2026-12-06T12:00:00Z',
      '2026-12-01T12:00:00Z',
      '2026-11-30T12:00:00Z',
      '2026-11-29T12:00:00Z',
      '2026-11-28T12:00:00Z',
    ])
    await logAt(member, dishes, ['2026-12-03T12:00:00Z'])

    const res = await as(member).get('/api/group/streaks')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      timeZone: 'Europe/Oslo',
      members: [
        {
          id: owner.id,
          streak: 3,
          longest: 4,
          days: [
            { day: '2026-12-02', logged: false, off: false },
            { day: '2026-12-03', logged: false, off: false },
            { day: '2026-12-04', logged: false, off: false },
            { day: '2026-12-05', logged: false, off: false },
            { day: '2026-12-06', logged: true, off: false },
            { day: '2026-12-07', logged: true, off: false },
            { day: '2026-12-08', logged: true, off: false },
          ],
        },
        {
          id: member.id,
          streak: 0,
          longest: 1,
          days: expect.arrayContaining([{ day: '2026-12-03', logged: true, off: false }]),
        },
      ],
    })
  })

  test('today does not break a streak until it is over', async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await logAt(owner, dishes, ['2026-12-07T12:00:00Z', '2026-12-06T12:00:00Z'])

    expect(await streakOf(owner)).toMatchObject({ streak: 2, longest: 2 })

    // 00:30 on Wednesday in Oslo: Tuesday is over, with no log.
    fakeClock('2026-12-08T23:30:00Z')
    expect(await streakOf(owner)).toMatchObject({ streak: 0, longest: 2 })
  })

  test('a removed log takes its day back', async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await logAt(owner, dishes, ['2026-12-07T12:00:00Z'])
    const { completion } = (await complete(owner, dishes, {})).body
    expect(await streakOf(owner)).toMatchObject({ streak: 2, longest: 2 })

    await as(owner).delete(`/api/completions/${completion.id}`)

    expect(await streakOf(owner)).toMatchObject({ streak: 1, longest: 1 })
  })

  test("a day starts at midnight in the household's time zone", async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    // 23:30 on the 6th and 00:30 on the 8th in Oslo: the 7th has no log. In UTC they are
    // on the 6th and the 7th, one after the other.
    await logAt(owner, dishes, ['2026-12-06T22:30:00Z', '2026-12-07T23:30:00Z'])

    expect(await streakOf(owner)).toMatchObject({ streak: 1, longest: 1 })

    await as(owner).patch('/api/group').send({ timeZone: 'UTC' })
    expect(await streakOf(owner)).toMatchObject({ streak: 2, longest: 2 })

    // Nepal is 5 hours and 45 minutes ahead: 04:15 on the 7th and 05:15 on the 8th.
    await as(owner).patch('/api/group').send({ timeZone: 'Asia/Kathmandu' })
    expect((await streakOf(owner)).days.slice(-3)).toEqual([
      { day: '2026-12-06', logged: false, off: false },
      { day: '2026-12-07', logged: true, off: false },
      { day: '2026-12-08', logged: true, off: false },
    ])
  })

  test('counts over both clock changes of a year, at the edges of the days', async () => {
    const owner = await newUser('Mia')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    // Oslo: Sunday 29 March 2026 has 23 hours, Sunday 25 October has 25.
    await logAt(owner, dishes, [
      '2026-03-28T22:59:00Z', // 23:59 on Saturday the 28th, UTC+1
      '2026-03-28T23:00:00Z', // 00:00 on Sunday
      '2026-03-29T22:00:00Z', // 00:00 on Monday the 30th, UTC+2
      '2026-10-24T21:59:00Z', // 23:59 on Saturday the 24th, UTC+2
      '2026-10-25T22:59:00Z', // 23:59 on Sunday, UTC+1
      '2026-10-25T23:00:00Z', // 00:00 on Monday the 26th
      '2026-10-27T22:59:00Z', // 23:59 on Tuesday the 27th
    ])

    expect(await streakOf(owner)).toMatchObject({ streak: 0, longest: 4 })
  })

  test('a new household is a fresh start, and only the people in it are in the answer', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dishes = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await logAt(member, dishes, ['2026-12-08T08:00:00Z', '2026-12-07T08:00:00Z'])
    await as(member).post('/api/group/leave')
    await as(member).post('/api/group').send({ name: 'New home', timeZone: 'Europe/Oslo' })

    const before = await as(owner).get('/api/group/streaks')

    expect(before.body.members.map(({ id }) => id)).toEqual([owner.id])
    expect(await streakOf(member)).toMatchObject({ streak: 0, longest: 0 })
  })

  test("never counts another household's logs, and needs a login and a household", async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const theirs = await createTask(stranger, { name: 'Dishes', basePoints: 2 })
    await complete(stranger, theirs, {})

    const res = await as(owner).get('/api/group/streaks')
    const noLogin = await request(app).get('/api/group/streaks')
    const noHousehold = await as(await newAccount()).get('/api/group/streaks')

    expect(res.body.members).toEqual([expect.objectContaining({ id: owner.id, longest: 0 })])
    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})

// The days come from SQL. Luxon knows the day of each single log, so the two are compared.
describe('the day of a log, over many years and clock changes', () => {
  // The days around some clock changes: Oslo, half an hour on Lord Howe, Ramadan in Morocco,
  // two in 8 days in Recife, and one at a minute past midnight in St John's.
  const CHANGES = [
    '2000-03-26',
    '2000-10-08',
    '2000-10-15',
    '2009-11-01',
    '2016-04-03',
    '2019-05-05',
    '2019-06-09',
    '2026-10-25',
  ]
  const ZONES = [
    'Europe/Oslo',
    'America/New_York',
    'America/St_Johns',
    'America/Recife',
    'Africa/Casablanca',
    'Australia/Lord_Howe',
    'Asia/Kathmandu',
    'UTC',
  ]
  const START = Date.parse('2000-01-01T00:00:00Z')
  const HOUR = 60 * 60 * 1000

  // Up to 36 hours around each change, and on any day since 2000.
  function randomMoments() {
    const between = (from, to) => new Date(from + Math.floor(Math.random() * (to - from)))
    const nearChanges = CHANGES.flatMap((day) => {
      const midnight = Date.parse(`${day}T00:00:00Z`)
      return Array.from({ length: 25 }, () => between(midnight - 24 * HOUR, midnight + 36 * HOUR))
    })
    const anyDay = Array.from({ length: 200 }, () => between(START, Date.now()))
    // Whole seconds: the column has no more.
    return [...nearChanges, ...anyDay].map((moment) => new Date(moment.setMilliseconds(0)))
  }

  test.each(ZONES)('is the one of the calendar in %s', async (timeZone) => {
    const owner = await newUser('Mia')
    await as(owner).patch('/api/group').send({ timeZone })
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    const moments = randomMoments()
    await TaskCompletion.bulkCreate(
      moments.map((completedAt) => ({ taskId: task.id, userId: owner.id, completedAt })),
    )

    const key = await householdDay(owner.groupId, timeZone, 'day')
    const rows = await countTimes(owner.groupId, {}, ['completedAt', key])

    const wrong = rows.filter(
      ({ completedAt, day }) =>
        DateTime.fromJSDate(completedAt, { zone: timeZone }).toISODate() !== day,
    )
    expect(rows.length).toBeGreaterThan(390)
    expect(wrong).toEqual([])
  })

  test('is found fast, also with one log in the year 2000', async () => {
    const owner = await newUser('Mia')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await completeLongAgo(owner, task, { completedAt: '2000-01-02T12:00:00Z' })

    const times = []
    for (let i = 0; i < 8; i += 1) {
      const start = performance.now()
      await householdDay(owner.groupId, 'Europe/Oslo', 'day')
      times.push(performance.now() - start)
    }

    // The fastest try, so a busy computer does not fail it: about 5 ms. Day by day it was 80.
    expect(Math.min(...times)).toBeLessThan(35)
  })
})
