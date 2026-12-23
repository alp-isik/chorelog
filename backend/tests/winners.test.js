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

// The winner of each month that is over: GET /api/group/winners.

async function winnersFor(user) {
  const { months } = (await as(user).get('/api/group/winners')).body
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
    const mop = await createTask(owner, { name: 'Mop', basePoints: 2, priority: 'high' })
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    // November: Mia 6 + 2 = 8, Leo 7. September: Leo 1. December and October: no winner.
    await completeLongAgo(owner, mop, { completedAt: '2026-11-03T12:00:00Z' })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-20T12:00:00Z', quantity: 2 })
    await completeLongAgo(member, dust, { completedAt: '2026-11-05T12:00:00Z', quantity: 7 })
    await completeLongAgo(member, dust, { completedAt: '2026-09-05T12:00:00Z' })
    await completeLongAgo(member, dust, { completedAt: '2026-12-02T12:00:00Z' })

    const res = await as(member).get('/api/group/winners')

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
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    const gym = await createTask(owner, { name: 'Gym', basePoints: 0 })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-03T12:00:00Z', quantity: 3 })
    await completeLongAgo(member, dust, { completedAt: '2026-11-04T12:00:00Z' })
    await completeLongAgo(member, dust, { completedAt: '2026-11-05T12:00:00Z', quantity: 2 })
    await completeLongAgo(owner, gym, { completedAt: '2026-10-05T12:00:00Z' })

    expect(await winnersFor(owner)).toEqual([
      { month: '2026-11', points: 3, winners: ['Leo', 'Mia'] },
    ])
  })

  test("a month starts at midnight in the household's time zone", async () => {
    const owner = await newUser('Mia')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    // Midnight of 1 November and 1 December in Oslo, and one minute before.
    await completeLongAgo(owner, dust, { completedAt: '2026-10-31T22:59:00Z' })
    await completeLongAgo(owner, dust, { completedAt: '2026-10-31T23:00:00Z', quantity: 2 })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-30T22:59:00Z', quantity: 4 })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-30T23:00:00Z' })
    // Midnight of 1 July in the summer time, and one minute before.
    await completeLongAgo(owner, dust, { completedAt: '2026-06-30T21:59:00Z' })
    await completeLongAgo(owner, dust, { completedAt: '2026-06-30T22:00:00Z', quantity: 5 })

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
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    await completeLongAgo(leaver, dust, { completedAt: '2026-11-03T12:00:00Z' })
    await completeLongAgo(deleted, dust, { completedAt: '2026-10-03T12:00:00Z' })
    await as(leaver).post('/api/group/leave')
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })

    const { months } = (await as(owner).get('/api/group/winners')).body

    expect(months.map((month) => month.winners)).toEqual([
      [{ id: leaver.id, username: 'Leo', isMember: false, color: null }],
      [{ id: deleted.id, username: 'Deleted member', isMember: false, color: null }],
    ])
  })

  test('the points of a chore that changed change the past months too', async () => {
    const owner = await newUser('Mia')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-03T12:00:00Z' })
    await as(owner).patch(`/api/tasks/${dust.id}`).send({ basePoints: 5 })

    expect((await winnersFor(owner))[0].points).toBe(5)
  })

  test("never counts another household's logs, and needs a login and a household", async () => {
    const owner = await newUser('Mia')
    const stranger = await newUser('Stranger')
    const theirs = await createTask(stranger, { name: 'Dishes', basePoints: 2 })
    await completeLongAgo(stranger, theirs, { completedAt: '2026-11-03T12:00:00Z' })

    const noLogin = await request(app).get('/api/group/winners')
    const noHousehold = await as(await newAccount()).get('/api/group/winners')

    expect(await winnersFor(owner)).toEqual([])
    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})
