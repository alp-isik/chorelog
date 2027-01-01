const {
  request,
  app,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createTask,
  completeLongAgo,
  fakeClock,
} = require('./helpers')

// The chart on History: GET /api/stats/chart. The expected numbers are counted by hand on the calendar.

async function chartOf(user, query) {
  const res = await as(user).get(`/api/stats/chart?${query}`)
  expect(res.status).toBe(200)
  return res.body
}

function logAt(user, task, completedAt, quantity = 1) {
  return completeLongAgo(user, task, { completedAt, quantity })
}

function personIn(chart, user) {
  return chart.people.find((person) => person.id === user.id)
}

describe('the chart', () => {
  let nora
  let elias
  let trash

  // Wednesday 30 December 2026, 13:00 in Oslo. Both joined today.
  beforeEach(async () => {
    fakeClock('2026-12-30T12:00:00Z')
    nora = await newUser('Nora')
    elias = await newMemberOf(nora, 'Elias')
    trash = await createTask(nora, { name: 'Trash', basePoints: 1 })
  })
  afterEach(() => jest.useRealTimers())

  test('a week has each day, with the amounts, the days off and one scale', async () => {
    // 23:30 UTC on Sunday is Monday in Oslo.
    await logAt(nora, trash, '2026-12-27T23:30:00Z', 3)
    await logAt(nora, trash, '2026-12-28T10:00:00Z', 2)
    await logAt(elias, trash, '2026-12-30T10:00:00Z')
    await logAt(elias, trash, '2026-12-20T10:00:00Z')
    await as(elias).post('/api/days-off').send({ from: '2026-12-26', to: '2027-01-02' })

    const chart = await chartOf(nora, 'period=week')

    expect(chart).toMatchObject({
      period: 'week',
      from: '2026-12-28',
      to: '2027-01-03',
      today: '2026-12-30',
      timeZone: 'Europe/Oslo',
      step: 'day',
      firstDay: '2026-12-20',
      earlier: '2026-12-27',
      later: null,
      max: 5,
      winners: [],
    })
    expect(chart.buckets[0]).toEqual({ from: '2026-12-28', to: '2026-12-28', days: 1 })
    expect(chart.buckets.map(({ days }) => days)).toEqual([1, 1, 1, 0, 0, 0, 0])
    expect(chart.people).toEqual([
      {
        id: nora.id,
        username: 'Nora',
        color: expect.any(String),
        isMember: true,
        joinedOn: '2026-12-28', // a log from before the join
        times: [5, 0, 0, 0, 0, 0, 0],
        daysOff: [0, 0, 0, 0, 0, 0, 0],
      },
      {
        id: elias.id,
        username: 'Elias',
        color: expect.any(String),
        isMember: true,
        joinedOn: '2026-12-20',
        times: [0, 0, 1, 0, 0, 0, 0],
        daysOff: [1, 1, 1, 0, 0, 0, 0],
      },
    ])
  })

  test('every period says the day of the first log of the home, or today when there is none', async () => {
    expect((await chartOf(nora, 'period=month')).firstDay).toBe('2026-12-30')
    // 23:30 UTC on 9 July is 10 July in Oslo.
    await logAt(elias, trash, '2026-07-09T23:30:00Z')
    await logAt(nora, trash, '2026-11-02T10:00:00Z')

    for (const query of [
      'period=week',
      'period=month&day=2026-11-15',
      'period=year',
      'period=all',
    ]) {
      expect((await chartOf(nora, query)).firstDay).toBe('2026-07-10')
    }
  })

  test('an earlier week has a way back and on', async () => {
    await logAt(nora, trash, '2026-12-10T10:00:00Z') // a Thursday
    const chart = await chartOf(nora, 'period=week&day=2026-12-16')

    expect(chart).toMatchObject({ from: '2026-12-14', to: '2026-12-20' })
    expect(chart).toMatchObject({ earlier: '2026-12-13', later: '2026-12-21', max: 0 })
    expect(chart.buckets.every(({ days }) => days === 1)).toBe(true)
    expect((await chartOf(nora, 'period=week&day=2026-12-13')).earlier).toBe(null)
  })

  test('a month has each day, and who won it when it is over', async () => {
    await logAt(nora, trash, '2026-11-30T10:00:00Z', 2)
    await logAt(elias, trash, '2026-11-01T10:00:00Z')
    await logAt(elias, trash, '2026-12-01T10:00:00Z')

    const november = await chartOf(nora, 'period=month&day=2026-11-15')
    expect(november).toMatchObject({ from: '2026-11-01', to: '2026-11-30', step: 'day' })
    expect(november.buckets).toHaveLength(30)
    expect(personIn(november, nora).times[29]).toBe(2)
    expect(personIn(november, elias).times[0]).toBe(1)
    expect(november.winners).toEqual([{ month: '2026-11', userIds: [nora.id] }])
    expect((await chartOf(nora, 'period=month')).winners).toEqual([])
  })

  test('a year has weeks from Monday, cut at its ends', async () => {
    // 1 January 2026 was a Thursday, so the first week has 4 days, and the 53rd too.
    await logAt(nora, trash, '2026-01-04T10:00:00Z')
    await logAt(nora, trash, '2026-01-05T10:00:00Z', 2)
    await logAt(elias, trash, '2026-02-10T10:00:00Z', 4)
    await logAt(elias, trash, '2025-12-31T10:00:00Z', 9)
    await as(nora).post('/api/days-off').send({ from: '2026-01-03', to: '2026-01-09' })

    const chart = await chartOf(nora, 'period=year')

    expect(chart).toMatchObject({ from: '2026-01-01', to: '2026-12-31', step: 'week', max: 4 })
    expect(chart).toMatchObject({ earlier: '2025-12-31', later: null })
    expect(chart.buckets).toHaveLength(53)
    expect(chart.buckets[0]).toEqual({ from: '2026-01-01', to: '2026-01-04', days: 4 })
    expect(chart.buckets[1]).toEqual({ from: '2026-01-05', to: '2026-01-11', days: 7 })
    expect(chart.buckets[52]).toEqual({ from: '2026-12-28', to: '2026-12-31', days: 3 })
    expect(personIn(chart, nora).times.slice(0, 3)).toEqual([1, 2, 0])
    expect(personIn(chart, nora).daysOff.slice(0, 3)).toEqual([2, 5, 0])
    expect(chart.winners).toEqual([
      { month: '2026-01', userIds: [nora.id] },
      { month: '2026-02', userIds: [elias.id] },
    ])
  })

  test('all time has whole months from the first log', async () => {
    await logAt(nora, trash, '2026-10-31T23:30:00Z', 2) // 00:30 on 1 November in Oslo
    await logAt(elias, trash, '2026-12-05T10:00:00Z')
    await as(nora).post('/api/days-off').send({ from: '2026-10-30', to: '2026-11-02' })

    const chart = await chartOf(nora, 'period=all')

    expect(chart).toMatchObject({ from: '2026-11-01', to: '2026-12-31', step: 'month' })
    expect(chart).toMatchObject({ earlier: null, later: null, max: 2 })
    expect(chart.buckets).toEqual([
      { from: '2026-11-01', to: '2026-11-30', days: 30 },
      { from: '2026-12-01', to: '2026-12-31', days: 30 },
    ])
    expect(personIn(chart, nora)).toMatchObject({ times: [2, 0], daysOff: [2, 0] })
    expect(personIn(chart, elias)).toMatchObject({ times: [0, 1], daysOff: [0, 0] })
  })

  test('says nobody won when the household hides its points', async () => {
    await logAt(nora, trash, '2026-11-30T10:00:00Z')
    await as(nora).patch('/api/group').send({ pointsHidden: true })

    expect((await chartOf(elias, 'period=year')).winners).toEqual([])
  })

  test('a household with no log starts today', async () => {
    const chart = await chartOf(nora, 'period=all')

    expect(chart).toMatchObject({ from: '2026-12-01', max: 0, winners: [] })
    expect(personIn(chart, nora)).toMatchObject({ joinedOn: '2026-12-30', times: [0] })
  })

  test('who left stays in the periods with their logs, with no color', async () => {
    await logAt(elias, trash, '2026-11-10T10:00:00Z')
    await as(elias).post('/api/group/leave').send({})

    const november = await chartOf(nora, 'period=month&day=2026-11-01')
    expect(personIn(november, elias)).toMatchObject({
      username: 'Elias',
      isMember: false,
      color: null,
      joinedOn: '2026-11-10',
    })
    expect(personIn(await chartOf(nora, 'period=week'), elias)).toBeUndefined()
  })

  test('another household is not in it', async () => {
    await logAt(nora, trash, '2026-12-30T10:00:00Z')
    const stranger = await newUser('Stranger')
    const chart = await chartOf(stranger, 'period=all')

    expect(chart.people.map(({ id }) => id)).toEqual([stranger.id])
    expect(chart.max).toBe(0)
  })

  test.each([
    'period=day',
    'period=range&from=2026-12-01&to=2026-12-02',
    'period=toString',
    'period=week&period=month',
    'day=2026-02-30',
    'day=2026-12-31',
    'day=soon',
    'day=2026-12-01&day=2026-12-02',
  ])('refuses %s', async (query) => {
    expect((await as(nora).get(`/api/stats/chart?${query}`)).status).toBe(400)
  })

  test('needs a login and a household', async () => {
    expect((await request(app).get('/api/stats/chart')).status).toBe(401)
    expect((await as(await newAccount()).get('/api/stats/chart')).status).toBe(403)
  })
})
