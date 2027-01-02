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

// The winner of each month that is over: GET /api/household/winners.

async function winnersFor(user) {
  const { months } = (await as(user).get('/api/household/winners')).body
  return months.map(({ month, points, winners }) => ({
    month,
    points,
    winners: winners.map((winner) => winner.username),
  }))
}

describe('the winners of the past months', () => {
  // Tuesday 8 December 2026, 10:00 in Oslo (UTC+1).
  beforeEach(() => fakeClock('2026-12-08T09:00:00Z'))
  afterEach(() => jest.useRealTimers())

  test('are the people with the most points, newest month first, without this month or an empty one', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    // 2 x 3 (high) = 6 points, and 1 point.
    const mop = await createChore(owner, { name: 'Mop', basePoints: 2, priority: 'high' })
    const dust = await createChore(owner, { name: 'Dust', basePoints: 1 })
    // November: Mia 6 + 2 = 8, Leo 7. September: Leo 1. December and October: no winner.
    await logLongAgo(owner, mop, { doneAt: '2026-11-03T12:00:00Z' })
    await logLongAgo(owner, dust, { doneAt: '2026-11-20T12:00:00Z', quantity: 2 })
    await logLongAgo(member, dust, { doneAt: '2026-11-05T12:00:00Z', quantity: 7 })
    await logLongAgo(member, dust, { doneAt: '2026-09-05T12:00:00Z' })
    await logLongAgo(member, dust, { doneAt: '2026-12-02T12:00:00Z' })

    const res = await as(member).get('/api/household/winners')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      timeZone: 'Europe/Oslo',
      months: [
        {
          month: '2026-11',
          points: 8,
          winners: [{ id: owner.id, username: 'Mia', isMember: true, color: 'blue' }],
        },
        {
          month: '2026-09',
          points: 1,
          winners: [{ id: member.id, username: 'Leo', isMember: true, color: 'green' }],
        },
      ],
    })
  })

  test('a tie has both, by name, and a month with only 0 points has nobody', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const dust = await createChore(owner, { name: 'Dust', basePoints: 1 })
    const gym = await createChore(owner, { name: 'Gym', basePoints: 0 })
    await logLongAgo(owner, dust, { doneAt: '2026-11-03T12:00:00Z', quantity: 3 })
    await logLongAgo(member, dust, { doneAt: '2026-11-04T12:00:00Z' })
    await logLongAgo(member, dust, { doneAt: '2026-11-05T12:00:00Z', quantity: 2 })
    await logLongAgo(owner, gym, { doneAt: '2026-10-05T12:00:00Z' })

    expect(await winnersFor(owner)).toEqual([
      { month: '2026-11', points: 3, winners: ['Leo', 'Mia'] },
    ])
  })

  test("a month starts at midnight in the household's time zone", async () => {
    const owner = await newUser('Mia')
    const dust = await createChore(owner, { name: 'Dust', basePoints: 1 })
    // Midnight of 1 November and 1 December in Oslo, and one minute before.
    await logLongAgo(owner, dust, { doneAt: '2026-10-31T22:59:00Z' })
    await logLongAgo(owner, dust, { doneAt: '2026-10-31T23:00:00Z', quantity: 2 })
    await logLongAgo(owner, dust, { doneAt: '2026-11-30T22:59:00Z', quantity: 4 })
    await logLongAgo(owner, dust, { doneAt: '2026-11-30T23:00:00Z' })
    // Midnight of 1 July in the summer time, and one minute before.
    await logLongAgo(owner, dust, { doneAt: '2026-06-30T21:59:00Z' })
    await logLongAgo(owner, dust, { doneAt: '2026-06-30T22:00:00Z', quantity: 5 })

    expect(await winnersFor(owner)).toEqual([
      { month: '2026-11', points: 6, winners: ['Mia'] },
      { month: '2026-10', points: 1, winners: ['Mia'] },
      { month: '2026-07', points: 5, winners: ['Mia'] },
      { month: '2026-06', points: 1, winners: ['Mia'] },
    ])
  })

  test('someone who left still wins the months before, grey, and a deleted account without its name', async () => {
    const owner = await newUser('Mia')
    const leaver = await newMemberOf(owner, 'Leo')
    const deleted = await newMemberOf(owner, 'Sam')
    const dust = await createChore(owner, { name: 'Dust', basePoints: 1 })
    await logLongAgo(leaver, dust, { doneAt: '2026-11-03T12:00:00Z' })
    await logLongAgo(deleted, dust, { doneAt: '2026-10-03T12:00:00Z' })
    await as(leaver).post('/api/household/leave')
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })

    const { months } = (await as(owner).get('/api/household/winners')).body

    expect(months.map((month) => month.winners)).toEqual([
      [{ id: leaver.id, username: 'Leo', isMember: false, color: null }],
      [{ id: deleted.id, username: 'Deleted member', isMember: false, color: null }],
    ])
  })

  test('the points of a chore that changed change the past months too', async () => {
    const owner = await newUser('Mia')
    const dust = await createChore(owner, { name: 'Dust', basePoints: 1 })
    await logLongAgo(owner, dust, { doneAt: '2026-11-03T12:00:00Z' })
    await as(owner).patch(`/api/chores/${dust.id}`).send({ basePoints: 5 })

    expect((await winnersFor(owner))[0].points).toBe(5)
  })

  test("never counts another household's logs, and needs a login and a household", async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const theirs = await createChore(stranger, { name: 'Dishes', basePoints: 2 })
    await logLongAgo(stranger, theirs, { doneAt: '2026-11-03T12:00:00Z' })

    const noLogin = await request(app).get('/api/household/winners')
    const noHousehold = await as(await newAccount()).get('/api/household/winners')

    expect(await winnersFor(owner)).toEqual([])
    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})
