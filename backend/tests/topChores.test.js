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
} = require('./helpers')

// The chores that gave a person the most points: GET /api/group/members/:id/top-chores.

function topPath(person, query = 'period=all') {
  return `/api/group/members/${person.id}/top-chores?${query}`
}

describe('the top chores of a person', () => {
  test('are the 3 with the most points, with how often, for anyone in the household', async () => {
    const owner = await newUser('Mia')
    const member = await newMemberOf(owner, 'Leo')
    const mop = await createTask(owner, { name: 'Mop', basePoints: 2, priority: 'high' })
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    const bins = await createTask(owner, { name: 'Bins', basePoints: 3 })
    const gym = await createTask(owner, { name: 'Gym', basePoints: 0 })
    const windows = await createTask(owner, { name: 'Windows', basePoints: 1 })
    // Mia: Dust 7, Mop 6, Bins 3, Windows 1, Gym 0.
    await complete(owner, dust, { quantity: 5 })
    await complete(owner, dust, { quantity: 2 })
    await complete(owner, mop, {})
    await complete(owner, bins, {})
    await complete(owner, windows, {})
    await complete(owner, gym, { quantity: 10 })
    await complete(member, windows, { quantity: 10 })

    const res = await as(member).get(topPath(owner))

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      period: 'all',
      since: null,
      until: null,
      timeZone: 'Europe/Oslo',
      chores: [
        { id: dust.id, name: 'Dust', ...IN_NO_ROOM, times: 7, points: 7 },
        { id: mop.id, name: 'Mop', ...IN_NO_ROOM, times: 1, points: 6 },
        { id: bins.id, name: 'Bins', ...IN_NO_ROOM, times: 1, points: 3 },
      ],
    })
  })

  test('add up the names on a list, each with its own points, also of an archived chore', async () => {
    const owner = await newUser('Mia')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [
        { label: 'Push', points: 4 },
        { label: 'Legs', points: 9 },
      ],
    })
    await complete(owner, gym, { selectedOptionId: gym.options[0].id, quantity: 2 })
    await complete(owner, gym, { selectedOptionId: gym.options[1].id })
    await as(owner).patch(`/api/tasks/${gym.id}/archive`)

    const res = await as(owner).get(topPath(owner))

    expect(res.body.chores).toEqual([
      { id: gym.id, name: 'Gym', ...IN_NO_ROOM, times: 3, points: 17 },
    ])
  })

  test('a dish counts with the points of its kind, like on the points list', async () => {
    const owner = await newUser('Mia')
    const dinner = await createTask(owner, {
      name: 'Make dinner',
      basePoints: 3,
      hasOptions: true,
      membersAddOptions: true,
      withKinds: true,
      options: [],
    })
    const pasta = dinner.options.find((option) => option.label === 'Pasta')
    await as(owner).patch(`/api/tasks/${dinner.id}/options/${pasta.id}`).send({ points: 7 })
    const added = await as(owner)
      .post(`/api/tasks/${dinner.id}/options`)
      .send({ label: 'Lasagne', parentId: pasta.id })
    await complete(owner, dinner, { selectedOptionId: added.body.option.id })
    await complete(owner, dinner, {})

    const res = await as(owner).get(topPath(owner))
    const points = await as(owner).get('/api/group/points?period=all')

    // Lasagne 7, and a dinner with no name 3.
    expect(res.body.chores).toEqual([
      { id: dinner.id, name: 'Make dinner', ...IN_NO_ROOM, times: 2, points: 10 },
    ])
    expect(points.body.members[0].points).toBe(10)
  })

  test('count only the days of the period, like the points', async () => {
    const owner = await newUser('Mia')
    const dust = await createTask(owner, { name: 'Dust', basePoints: 1 })
    await completeLongAgo(owner, dust, { completedAt: '2026-11-02T22:59:00Z' }) // 23:59 on the 2nd, out
    await completeLongAgo(owner, dust, { completedAt: '2026-11-02T23:00:00Z' }) // in
    await completeLongAgo(owner, dust, { completedAt: '2026-11-04T23:00:00Z' }) // the 5th, out

    const res = await as(owner).get(topPath(owner, 'period=range&from=2026-11-03&to=2026-11-04'))

    expect(res.body.chores).toEqual([expect.objectContaining({ times: 1, points: 1 })])
    expect(res.body.since).toBe('2026-11-02T23:00:00.000Z')
    expect((await as(owner).get(topPath(owner, 'period=decade'))).status).toBe(400)
  })

  test('are only for people in the same household', async () => {
    const owner = await newUser('Mia')
    const leaver = await newMemberOf(owner, 'Leo')
    const stranger = await newUser('Stranger')
    await as(leaver).post('/api/group/leave')

    for (const person of [stranger, leaver, { id: 99999999 }]) {
      const res = await as(owner).get(topPath(person))
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('That person is not in your household.')
    }
    expect((await as(owner).get(topPath({ id: 'abc' }))).status).toBe(400)
    expect((await request(app).get(topPath(owner))).status).toBe(401)
    expect((await as(await newAccount()).get(topPath(owner))).status).toBe(403)
  })
})
