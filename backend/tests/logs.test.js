const {
  request,
  app,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createChore,
  logChore,
  logLongAgo,
  fakeClock,
} = require('./helpers')
const { Chore, ChoreOption, Log } = require('../models')

let admin

// Sequelize won't change createdAt through the model, so this goes
// straight to the table. The connection runs in UTC, like the column.
function pretendLoggedHoursAgo(log, hours) {
  return Log.sequelize.query(
    'UPDATE logs SET createdAt = UTC_TIMESTAMP() - INTERVAL ? HOUR WHERE id = ?',
    { replacements: [hours, log.id] },
  )
}

beforeAll(async () => {
  admin = await newUser('admin')
})

describe('points', () => {
  test('basePoints × priority × quantity', async () => {
    const chore = await createChore(admin, {
      name: 'Vacuum',
      basePoints: 10,
      priority: 'high', // × 3
    })

    const res = await logChore(admin, chore, { quantity: 2 })

    expect(res.status).toBe(201)
    expect(res.body.log.pointsEarned).toBe(60)
  })

  test("a chore with options uses the chosen option's points", async () => {
    const chore = await createChore(admin, {
      name: 'Laundry',
      priority: 'medium', // × 2
      hasOptions: true,
      options: [
        { label: 'Wash', points: 5 },
        { label: 'Fold', points: 8 },
      ],
    })

    const res = await logChore(admin, chore, {
      selectedOptionId: chore.options[1].id,
    })

    expect(res.body.log.option.label).toBe('Fold')
    expect(res.body.log.pointsEarned).toBe(16)
  })

  test("changing a chore's points also changes its past logs", async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Cook', basePoints: 5 })
    await logChore(owner, chore)

    await as(owner).patch(`/api/chores/${chore.id}`).send({ basePoints: 8 })
    const res = await as(owner).get('/api/logs/page')

    expect(res.body.logs[0].pointsEarned).toBe(8)
  })
})

describe('logging a chore', () => {
  test('works with no body: quantity 1, dated now, logged by you', async () => {
    const chore = await createChore(admin, { name: 'Bins', basePoints: 2 })

    const res = await as(admin).post(`/api/chores/${chore.id}/logs`)

    expect(res.status).toBe(201)
    expect(res.body.log.quantity).toBe(1)
    expect(res.body.log.user.id).toBe(admin.id)
    expect(res.body.log.user).not.toHaveProperty('passwordHash')
  })

  test('the same chore can be logged again straight away', async () => {
    const chore = await createChore(admin, { name: 'Meal', basePoints: 3 })

    const first = await logChore(admin, chore)
    const second = await logChore(admin, chore)

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)
  })

  test('quantity must be a whole number of at least 1', async () => {
    const chore = await createChore(admin, { name: 'Bags', basePoints: 1 })

    for (const quantity of [0, -2, 1.5, 'three']) {
      const res = await logChore(admin, chore, { quantity })
      expect(res.status).toBe(400)
    }
  })

  test('can be given a past time, which is stored in UTC', async () => {
    const chore = await createChore(admin, { name: 'Gym', basePoints: 5 })

    // 20:30 in Oslo in summer is 18:30 UTC.
    const res = await logLongAgo(admin, chore, {
      doneAt: '2026-09-29T20:30+02:00',
    })

    expect(res.status).toBe(201)
    expect(res.body.log.doneAt).toBe('2026-09-29T18:30:00.000Z')
  })

  test("can't be given a future time or something that isn't a time", async () => {
    const chore = await createChore(admin, { name: 'Gym', basePoints: 5 })

    const future = await logChore(admin, chore, {
      doneAt: '2099-01-01T00:00:00Z',
    })
    const nonsense = await logChore(admin, chore, { doneAt: 'banana' })

    expect(future.status).toBe(400)
    expect(nonsense.status).toBe(400)
  })

  test('counts a time a minute ahead as now, for a phone clock that runs ahead', async () => {
    const chore = await createChore(admin, { name: 'Gym', basePoints: 5 })
    const before = Date.now()

    const aMinuteAhead = await logChore(admin, chore, {
      doneAt: new Date(before + 60 * 1000).toISOString(),
    })
    const tenMinutesAhead = await logChore(admin, chore, {
      doneAt: new Date(before + 10 * 60 * 1000).toISOString(),
    })

    expect(aMinuteAhead.status).toBe(201)
    const stored = new Date(aMinuteAhead.body.log.doneAt).getTime()
    // MySQL keeps whole seconds.
    expect(stored).toBeGreaterThanOrEqual(Math.floor(before / 1000) * 1000)
    expect(stored).toBeLessThanOrEqual(Date.now())
    expect(tenMinutesAhead.status).toBe(400)
  })

  test('can say how long ago the tap was, for a second try', async () => {
    const chore = await createChore(admin, { name: 'Gym', basePoints: 5 })
    const before = Date.now()

    const twoMinutes = await logChore(admin, chore, { secondsAgo: 120 })
    const tooLong = await logChore(admin, chore, { secondsAgo: 40 * 24 * 60 * 60 })

    expect(twoMinutes.status).toBe(201)
    const stored = new Date(twoMinutes.body.log.doneAt).getTime()
    // MySQL keeps whole seconds.
    expect(stored).toBeGreaterThanOrEqual(before - 121 * 1000)
    expect(stored).toBeLessThanOrEqual(Date.now() - 120 * 1000)
    expect(tooLong.body.error).toBe('You can log a chore at most 30 days back.')
    for (const secondsAgo of [-60, 1.5, 'long', 1e300]) {
      const res = await logChore(admin, chore, { secondsAgo })
      expect(res.status).toBe(400)
    }
  })

  test('the time must be ISO text with a time zone, on a real day', async () => {
    const chore = await createChore(admin, { name: 'Dates', basePoints: 1 })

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
    for (const doneAt of badDates) {
      const res = await logLongAgo(admin, chore, { doneAt })
      expect(res.status).toBe(400)
    }

    const withTime = await logLongAgo(admin, chore, {
      doneAt: '2026-09-29T18:30:00Z',
    })
    expect(withTime.status).toBe(201)
    expect(withTime.body.log.doneAt).toBe('2026-09-29T18:30:00.000Z')
  })

  describe('at most 30 days back', () => {
    afterEach(() => jest.useRealTimers())

    test("counted in days of the household's time zone", async () => {
      // 00:30 on 1 March 2027 in Oslo (UTC+1). In UTC it is still February.
      fakeClock('2027-02-28T23:30:00Z')
      const owner = await newUser('owner')
      const chore = await createChore(owner, { name: 'Gym', basePoints: 5 })

      // 30 January starts at 23:00 UTC on the 29th.
      const firstMoment = await logChore(owner, chore, { doneAt: '2027-01-29T23:00:00Z' })
      const dayBefore = await logChore(owner, chore, { doneAt: '2027-01-29T22:59:59Z' })
      const lastYear = await logChore(owner, chore, { doneAt: '2026-01-05T12:00:00Z' })

      expect(firstMoment.status).toBe(201)
      for (const res of [dayBefore, lastYear]) {
        expect(res.status).toBe(400)
        expect(res.body.error).toBe('You can log a chore at most 30 days back.')
      }
    })

    test('from the start of the first day, also when today has no midnight', async () => {
      // Friday 24 April 2026 in Cairo starts at 01:00: the clocks skip the hour after midnight.
      fakeClock('2026-04-24T10:00:00Z')
      const owner = await newUser('owner')
      await as(owner).patch('/api/household').send({ timeZone: 'Africa/Cairo' })
      const chore = await createChore(owner, { name: 'Gym', basePoints: 5 })

      const res = await logChore(owner, chore, { doneAt: '2026-03-25T00:30:00+02:00' })

      expect(res.status).toBe(201)
    })

    test('a second try of a log that was saved in time still gets its answer', async () => {
      fakeClock('2027-02-28T22:59:00Z')
      const owner = await newUser('owner')
      const chore = await createChore(owner, { name: 'Gym', basePoints: 5 })
      const body = { doneAt: '2027-01-29T11:00:00Z', requestId: 'just-before-midnight' }
      const first = await logChore(owner, chore, body)

      fakeClock('2027-02-28T23:01:00Z')
      const again = await logChore(owner, chore, body)

      expect(first.status).toBe(201)
      expect(again.status).toBe(201)
      expect(again.body.log.id).toBe(first.body.log.id)
    })
  })

  test('quantity can be at most 10: for more, log it again', async () => {
    const chore = await createChore(admin, { name: 'Bags of 10', basePoints: 1 })

    const ten = await logChore(admin, chore, { quantity: 10 })
    const eleven = await logChore(admin, chore, { quantity: 11 })

    expect(ten.status).toBe(201)
    expect(ten.body.log.quantity).toBe(10)
    expect(eleven.status).toBe(400)
    expect(eleven.body.error).toBe(
      'The amount must be a whole number from 1 to 10. For more, log it again.',
    )
  })

  test('a note has at most 500 characters, counted like the field in the app', async () => {
    const chore = await createChore(admin, { name: 'Chatty', basePoints: 1 })

    const longest = await logChore(admin, chore, { note: 'y'.repeat(500) })
    const tooLong = await logChore(admin, chore, { note: 'y'.repeat(501) })
    const emoji = await logChore(admin, chore, { note: '😀'.repeat(251) })

    expect(longest.status).toBe(201)
    for (const res of [tooLong, emoji]) {
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('The note can be at most 500 characters.')
    }
  })

  test('an older note that is longer still shows in full, and can go', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Old', basePoints: 1 })
    const old = await Log.create(
      { choreId: chore.id, userId: owner.id, note: 'y'.repeat(9000) },
      { validate: false },
    )

    const [log] = (await as(owner).get('/api/logs/page')).body.logs
    const removed = await as(owner).delete(`/api/logs/${old.id}`)

    expect(log.note).toHaveLength(9000)
    expect(removed.status).toBe(200)
  })

  test('quantity and option id can be sent as text, like a form sends them', async () => {
    const chore = await createChore(admin, {
      name: 'Form',
      hasOptions: true,
      options: [{ label: 'Only', points: 4 }],
    })

    const res = await logChore(admin, chore, {
      selectedOptionId: String(chore.options[0].id),
      quantity: '2',
    })
    const badId = await logChore(admin, chore, {
      selectedOptionId: `${chore.options[0].id}abc`,
    })
    const badQuantity = await logChore(admin, chore, {
      selectedOptionId: chore.options[0].id,
      quantity: '2.5',
    })

    expect(res.status).toBe(201)
    expect(res.body.log.pointsEarned).toBe(8)
    expect(badId.status).toBe(400)
    expect(badQuantity.status).toBe(400)
  })

  test('a chore with options needs one of its own options', async () => {
    const chore = await createChore(admin, {
      name: 'Workout',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    const otherChore = await createChore(admin, {
      name: 'Other',
      hasOptions: true,
      options: [{ label: 'Elsewhere', points: 1 }],
    })

    const none = await logChore(admin, chore, {})
    const foreign = await logChore(admin, chore, {
      selectedOptionId: otherChore.options[0].id,
    })

    expect(none.status).toBe(400)
    expect(foreign.status).toBe(400)
  })

  test('a chore that requires a note rejects a log without one', async () => {
    const chore = await createChore(admin, {
      name: 'Other',
      basePoints: 1,
      requiresNote: true,
    })

    const without = await logChore(admin, chore, {})
    const withNote = await logChore(admin, chore, { note: 'Fixed the tap' })

    expect(without.status).toBe(400)
    expect(withNote.status).toBe(201)
    expect(withNote.body.log.note).toBe('Fixed the tap')
  })

  test('a blank note does not count as a note', async () => {
    const chore = await createChore(admin, {
      name: 'Other',
      basePoints: 1,
      requiresNote: true,
    })

    const res = await logChore(admin, chore, { note: '   ' })

    expect(res.status).toBe(400)
  })

  test('a note that is not text is refused', async () => {
    const chore = await createChore(admin, { name: 'Dishes', basePoints: 1 })

    const res = await logChore(admin, chore, { note: true })

    expect(res.status).toBe(400)
  })

  test("an archived chore can't be logged", async () => {
    const chore = await createChore(admin, { name: 'Retired', basePoints: 1 })
    await as(admin).patch(`/api/chores/${chore.id}/archive`)

    const res = await logChore(admin, chore)

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This chore is not on the list any more.')
  })

  test("another household's chore can't be logged", async () => {
    const outsider = await newUser('outsider')
    const chore = await createChore(admin, { name: 'Ours', basePoints: 1 })

    const res = await logChore(outsider, chore)

    expect(res.status).toBe(404)
  })

  test('a member can log any chore in their household', async () => {
    const member = await newMemberOf(admin)
    const chore = await createChore(admin, { name: 'Shared', basePoints: 1 })

    const res = await logChore(member, chore)

    expect(res.status).toBe(201)
    expect(res.body.log.user.id).toBe(member.id)
  })
})

// Someone deletes the chore or option at the same moment as the log is made.
// A hook on the model runs the delete at that exact moment, just before or
// just after the log is written.
describe('a chore deleted while it is being logged', () => {
  const GONE = 'Someone just deleted this.'

  async function logWhileDeleting(chore, when, deleteIt, body) {
    Log.addHook(when, 'deleteAtTheSameMoment', deleteIt)
    try {
      return await logChore(admin, chore, body)
    } finally {
      Log.removeHook(when, 'deleteAtTheSameMoment')
    }
  }

  test('deleted just before the log is written: 404', async () => {
    const chore = await createChore(admin, { name: 'Gone before', basePoints: 1 })

    const res = await logWhileDeleting(chore, 'beforeCreate', () =>
      Chore.destroy({ where: { id: chore.id } }),
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
  })

  test('deleted just after the log is written: 404, and the log is gone', async () => {
    const chore = await createChore(admin, { name: 'Gone after', basePoints: 1 })

    const res = await logWhileDeleting(chore, 'afterCreate', () =>
      Chore.destroy({ where: { id: chore.id } }),
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
    expect(await Log.count({ where: { choreId: chore.id } })).toBe(0)
  })

  test('the picked option deleted just before the log is written: 404', async () => {
    const chore = await createChore(admin, {
      name: 'Option gone',
      hasOptions: true,
      options: [
        { label: 'Wash', points: 5 },
        { label: 'Fold', points: 8 },
      ],
    })
    const option = chore.options[0]

    const res = await logWhileDeleting(
      chore,
      'beforeCreate',
      () => ChoreOption.destroy({ where: { id: option.id } }),
      { selectedOptionId: option.id },
    )

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(GONE)
  })
})

// The hook starts a log at the worst moment for an edit by the same person: after the edit
// has locked their row, before it saves the chore. A log needs both rows too.
test('an admin who edits a chore while a log of their own is on its way keeps both', async () => {
  const chore = await createChore(admin, { name: 'Edited while logged', basePoints: 1 })
  let log
  Chore.addHook('beforeUpdate', 'logAtTheSameMoment', async () => {
    log = logChore(admin, chore).then((res) => res)
    await new Promise((resolve) => setTimeout(resolve, 300))
  })

  let edit
  try {
    edit = await as(admin).patch(`/api/chores/${chore.id}`).send({ basePoints: 5 })
  } finally {
    Chore.removeHook('beforeUpdate', 'logAtTheSameMoment')
  }

  expect((await log).status).toBe(201)
  expect(edit.status).toBe(200)
  expect(edit.body.chore.basePoints).toBe(5)
})

describe('listing logs', () => {
  test("shows the whole household's logs, newest chore date first", async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const outsider = await newUser('outsider')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    const theirChore = await createChore(outsider, { name: 'Theirs', basePoints: 1 })
    await logLongAgo(owner, chore, { doneAt: '2026-09-01T12:00:00Z' })
    await logLongAgo(member, chore, { doneAt: '2026-09-03T12:00:00Z' })
    await logLongAgo(owner, chore, { doneAt: '2026-09-02T12:00:00Z' })
    await logChore(outsider, theirChore)

    const res = await as(owner).get('/api/logs/page')

    expect(res.status).toBe(200)
    expect(res.body.logs.map((c) => c.doneAt.slice(0, 10))).toEqual([
      '2026-09-03',
      '2026-09-02',
      '2026-09-01',
    ])
  })

  test('of logs for the same time, the one made last comes first', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    const noon = { doneAt: '2026-09-01T12:00:00Z' }
    const first = await logLongAgo(owner, chore, noon)
    const second = await logLongAgo(owner, chore, noon)

    const res = await as(owner).get('/api/logs/page')

    expect(res.body.logs.map((log) => log.id)).toEqual([second.body.log.id, first.body.log.id])
  })

  test('history for one chore shows only that chore', async () => {
    const owner = await newUser('owner')
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    const bins = await createChore(owner, { name: 'Bins', basePoints: 1 })
    await logChore(owner, dishes)
    await logChore(owner, dishes)
    await logChore(owner, bins)

    const res = await as(owner).get(`/api/chores/${dishes.id}/logs`)

    expect(res.body.logs).toHaveLength(2)
  })

  test("history for another household's chore is not found", async () => {
    const outsider = await newUser('outsider')
    const chore = await createChore(admin, { name: 'Private', basePoints: 1 })
    await logChore(admin, chore)

    const res = await as(outsider).get(`/api/chores/${chore.id}/logs`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'This chore is gone already.' })
  })

  test('history for an archived chore still shows its logs', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Old chore', basePoints: 1 })
    await logChore(owner, chore)
    await as(owner).patch(`/api/chores/${chore.id}/archive`)

    const res = await as(owner).get(`/api/chores/${chore.id}/logs`)

    expect(res.status).toBe(200)
    expect(res.body.logs).toHaveLength(1)
  })

  test("a log of someone who deleted their account shows 'Deleted member' and keeps its points", async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2, priority: 'high' })
    await logChore(member, chore, { quantity: 2 })
    await as(member).delete('/api/auth/me').send({ currentPassword: member.password })

    const all = await as(owner).get('/api/logs/page')
    const forChore = await as(owner).get(`/api/chores/${chore.id}/logs`)

    // 2 points x 3 (high priority) x 2 times.
    for (const res of [all, forChore]) {
      expect(res.body.logs).toHaveLength(1)
      expect(res.body.logs[0].user).toEqual({ id: member.id, username: 'Deleted member' })
      expect(res.body.logs[0].pointsEarned).toBe(12)
    }
  })

  test('a log of someone who left the household keeps their name', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    await logChore(member, chore)
    await as(member).post('/api/household/leave')

    const res = await as(owner).get('/api/logs/page')

    expect(res.body.logs).toHaveLength(1)
    expect(res.body.logs[0].user).toEqual({ id: member.id, username: 'Mia' })
  })
})

describe('listing only recent logs with ?days', () => {
  test('returns the logs typed in during the last days, backdated ones too', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dust', basePoints: 1 })
    const recent = (await logChore(owner, chore)).body.log
    const backdated = (await logLongAgo(owner, chore, { doneAt: '2026-01-05T09:00:00Z' })).body.log
    const old = (await logChore(owner, chore)).body.log
    await pretendLoggedHoursAgo(old, 8 * 24)

    const res = await as(owner).get('/api/logs?days=7')

    expect(res.status).toBe(200)
    const ids = res.body.logs.map((log) => log.id)
    expect(ids).toEqual([recent.id, backdated.id])
  })

  test('has only what "Your usual" needs of a log', async () => {
    const owner = await newUser('owner')
    const { body: home } = await as(owner)
      .put('/api/rooms')
      .send({
        floors: [
          { name: 'Downstairs', rooms: [{ name: 'Kitchen', kind: 'kitchen' }] },
          { name: 'Upstairs', rooms: [{ name: 'Office', kind: 'office' }] },
        ],
      })
    const [kitchen, office] = home.rooms
    const chore = await createChore(owner, { name: 'Dust', basePoints: 1, roomScope: 'home' })
    const { log } = (await logChore(owner, chore, { quantity: 2, note: 'Long' })).body

    const res = await as(owner).get('/api/logs?days=30')

    expect(res.body.logs).toEqual([
      {
        id: log.id,
        quantity: 2,
        doneAt: log.doneAt,
        isWholeHome: true,
        chore: { id: chore.id, name: 'Dust' },
        user: { id: owner.id },
        rooms: [
          { id: kitchen.id, name: 'Kitchen', floorName: 'Downstairs' },
          { id: office.id, name: 'Office', floorName: 'Upstairs' },
        ],
      },
    ])
  })

  test.each(['?days=0', '?days=-1', '?days=1.5', '?days=abc', '?days=32', '?days=', ''])(
    '/api/logs%s gives 400',
    async (query) => {
      const res = await as(admin).get(`/api/logs${query}`)

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('days must be a whole number from 1 to 31.')
    },
  )

  test('days given twice gives 400', async () => {
    const res = await as(admin).get('/api/logs?days=1&days=2')

    expect(res.status).toBe(400)
  })
})

// 30 logs a page. Each test writes its logs straight to the table, because
// 60 requests would be slow.
describe('reading the logs page by page', () => {
  // Log 1 is the oldest. Each is an hour after the one before, from noon UTC
  // on 1 September 2026.
  async function addLogs(user, chore, count) {
    const first = Date.UTC(2026, 8, 1, 12)
    const rows = Array.from({ length: count }, (_, index) => ({
      choreId: chore.id,
      userId: user.id,
      note: `log ${index + 1}`,
      doneAt: new Date(first + index * 60 * 60 * 1000),
    }))
    await Log.bulkCreate(rows)
  }

  function notes(res) {
    return res.body.logs.map((log) => log.note)
  }

  // ['log 40', 'log 39', ... 'log 11']
  function notesFrom(newest, oldest) {
    return Array.from({ length: newest - oldest + 1 }, (_, index) => `log ${newest - index}`)
  }

  test('sends 30 logs, newest first, and next until the last page', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    await addLogs(owner, chore, 65)

    const first = await as(owner).get('/api/logs/page')
    const second = await as(owner).get(`/api/logs/page?after=${first.body.next}`)
    const third = await as(owner).get(`/api/logs/page?after=${second.body.next}`)

    expect(notes(first)).toEqual(notesFrom(65, 36))
    expect(notes(second)).toEqual(notesFrom(35, 6))
    expect(notes(third)).toEqual(notesFrom(5, 1))
    expect(third.body.next).toBeNull()
    expect(first.body.logs[0]).toMatchObject({
      chore: { id: chore.id, name: 'Dishes' },
      user: { id: owner.id, username: 'owner' },
      quantity: 1,
      pointsEarned: 2,
    })
  })

  test('says there is no next page when the logs fill exactly one page', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    await addLogs(owner, chore, 30)

    const res = await as(owner).get('/api/logs/page')

    expect(res.body.logs).toHaveLength(30)
    expect(res.body.next).toBeNull()
  })

  test('no gap and no double when logs come and go between two pages', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    await addLogs(owner, chore, 40)

    const first = await as(owner).get('/api/logs/page')
    // A new one on top, a late one far down, and the last log of the page is undone.
    await logChore(owner, chore, { note: 'new' })
    await logLongAgo(owner, chore, { note: 'late', doneAt: '2026-08-01T12:00:00Z' })
    await as(owner).delete(`/api/logs/${first.body.logs.at(-1).id}`)
    const second = await as(owner).get(`/api/logs/page?after=${first.body.next}`)

    expect(notes(first)).toEqual(notesFrom(40, 11))
    expect(notes(second)).toEqual([...notesFrom(10, 1), 'late'])
  })

  test('keeps logs of the same moment in one order over two pages', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    const doneAt = new Date('2026-09-01T12:00:00Z')
    const rows = Array.from({ length: 35 }, () => ({
      choreId: chore.id,
      userId: owner.id,
      doneAt,
    }))
    await Log.bulkCreate(rows)

    const first = await as(owner).get('/api/logs/page')
    const second = await as(owner).get(`/api/logs/page?after=${first.body.next}`)

    const ids = [...first.body.logs, ...second.body.logs].map((log) => log.id)
    expect(new Set(ids).size).toBe(35)
    expect(ids).toEqual([...ids].sort((a, b) => b - a))
  })

  test('with userId, sends only the logs of that person', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    await addLogs(member, chore, 33)
    await logChore(owner, chore)

    const first = await as(owner).get(`/api/logs/page?userId=${member.id}`)
    const second = await as(owner).get(
      `/api/logs/page?userId=${member.id}&after=${first.body.next}`,
    )

    expect(notes(first)).toEqual(notesFrom(33, 4))
    expect(notes(second)).toEqual(notesFrom(3, 1))
  })

  test('the history of one chore has pages too, and no other chore', async () => {
    const owner = await newUser('owner')
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    const bins = await createChore(owner, { name: 'Bins', basePoints: 1 })
    await addLogs(owner, dishes, 31)
    await logChore(owner, bins, { note: 'bins' })

    const path = `/api/chores/${dishes.id}/logs`
    const first = await as(owner).get(path)
    const second = await as(owner).get(`${path}?after=${first.body.next}`)

    expect(notes(first)).toEqual(notesFrom(31, 2))
    expect(notes(second)).toEqual(['log 1'])
    expect(second.body.next).toBeNull()
  })

  test('the history of one chore can be of one period, over its pages', async () => {
    const owner = await newUser('owner')
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    // Log 1 to 40, one each hour from 14:00 on 1 September in Oslo. Log 11 is at 00:00 on
    // the 2nd, log 35 at 00:00 on the 3rd.
    await addLogs(owner, dishes, 40)
    await logChore(owner, dishes, { note: 'today' })
    const path = `/api/chores/${dishes.id}/logs`

    const oneDay = await as(owner).get(`${path}?from=2026-09-02&to=2026-09-02`)
    const asRange = await as(owner).get(`${path}?period=range&from=2026-09-02&to=2026-09-02`)
    const first = await as(owner).get(`${path}?from=2026-09-01&to=2026-09-03`)
    const second = await as(owner).get(
      `${path}?from=2026-09-01&to=2026-09-03&after=${first.body.next}`,
    )
    const today = await as(owner).get(`${path}?period=day`)

    expect(notes(oneDay)).toEqual(notesFrom(34, 11))
    expect(asRange.body).toEqual(oneDay.body)
    expect(notes(first)).toEqual(notesFrom(40, 11))
    expect(notes(second)).toEqual(notesFrom(10, 1))
    expect(second.body.next).toBeNull()
    expect(notes(today)).toEqual(['today'])
  })

  test('refuses an unknown period and wrong days, like the stats', async () => {
    const chore = await createChore(admin, { name: 'Dates of logs', basePoints: 1 })
    const DAYS =
      'from and to must be dates like 2026-12-01 from the years 2000 to 2999, and from must not be after to.'
    const wrong = {
      'period=decade': 'period must be day, week, lastWeek, month, lastMonth, year, all or range.',
      'period=range': DAYS,
      'from=2026-09-01': DAYS,
      'to=2026-09-01': DAYS,
      'from=2026-09-03&to=2026-09-01': DAYS,
      'from=2026-02-30&to=2026-03-01': DAYS,
    }
    for (const [query, error] of Object.entries(wrong)) {
      const res = await as(admin).get(`/api/chores/${chore.id}/logs?${query}`)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe(error)
    }
  })

  test("never shows another household's logs, also when asked for a person in it", async () => {
    const owner = await newUser('owner')
    const stranger = await newUser('stranger')
    const theirs = await createChore(stranger, { name: 'Theirs', basePoints: 2 })
    await logChore(stranger, theirs)

    const all = await as(owner).get('/api/logs/page')
    const ofStranger = await as(owner).get(`/api/logs/page?userId=${stranger.id}`)

    expect(all.body).toEqual({ logs: [], next: null })
    expect(ofStranger.body).toEqual({ logs: [], next: null })
  })

  test('with a period, sends only its logs, also for one person', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'Mia')
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 2 })
    // In Oslo, 23:30 on 31 October and 00:30 on 1 November.
    await logLongAgo(owner, chore, { note: 'Oct', doneAt: '2026-10-31T22:30:00Z' })
    await logLongAgo(owner, chore, { note: 'Nov', doneAt: '2026-10-31T23:30:00Z' })
    await logLongAgo(member, chore, { note: 'Mia', doneAt: '2026-11-20T10:00:00Z' })
    const november = 'period=range&from=2026-11-01&to=2026-11-30'

    const all = await as(owner).get(`/api/logs/page?${november}`)
    const ofOwner = await as(owner).get(`/api/logs/page?${november}&userId=${owner.id}`)
    const wrong = await as(owner).get('/api/logs/page?period=monday')

    expect(notes(all)).toEqual(['Mia', 'Nov'])
    expect(notes(ofOwner)).toEqual(['Nov'])
    expect(wrong.status).toBe(400)
  })

  test('refuses a wrong place or person', async () => {
    const wrongPlaces = ['after=', 'after=5', 'after=2026-13-45T10:00:00.000Z_1', 'after=a&after=b']
    for (const query of wrongPlaces) {
      const res = await as(admin).get(`/api/logs/page?${query}`)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('after must be the next value of the page before.')
    }
    const wrongPerson = await as(admin).get('/api/logs/page?userId=2abc')
    expect(wrongPerson.status).toBe(400)
  })

  test('needs a login and a household', async () => {
    const loner = await newAccount()

    const noLogin = await request(app).get('/api/logs/page')
    const noHousehold = await as(loner).get('/api/logs/page')

    expect(noLogin.status).toBe(401)
    expect(noHousehold.status).toBe(403)
  })
})

describe('changing a new log', () => {
  const change = (user, log, body) => as(user).patch(`/api/logs/${log.id}`).send(body)
  const newDinner = (user) =>
    createChore(user, {
      name: 'Make dinner',
      basePoints: 2,
      priority: 'medium', // × 2
      hasOptions: true,
      membersAddOptions: true,
      options: [{ label: 'Pasta' }, { label: 'Lobster pasta', points: 9 }],
    })

  test('puts a dish on your own log, with its points, and makes no second log', async () => {
    const owner = await newUser('cook')
    const member = await newMemberOf(owner, 'Mia')
    const chore = await newDinner(owner)
    const [pasta, lobster] = chore.options
    await logChore(owner, chore)
    const body = { selectedOptionId: pasta.id, quantity: 2, note: 'Yum' }
    const log = (await logChore(member, chore, body)).body.log

    const res = await change(member, log, { selectedOptionId: lobster.id })

    expect(res.status).toBe(200)
    expect(res.body.log).toMatchObject({
      id: log.id,
      quantity: 2,
      note: 'Yum',
      doneAt: log.doneAt,
    })
    expect(res.body.log.option.label).toBe('Lobster pasta')
    expect(res.body.log.pointsEarned).toBe(9 * 2 * 2)
    expect(res.body.sameDay.people).toEqual([{ id: owner.id, username: 'cook' }])
    expect((await as(owner).get('/api/logs/page')).body.logs).toHaveLength(2)
  })

  test('changes the day, the amount and the note, and null takes them back', async () => {
    const chore = await newDinner(admin)
    const log = (await logChore(admin, chore, { selectedOptionId: chore.options[0].id })).body.log
    // The database keeps no milliseconds.
    const dayAgo = Math.floor(Date.now() / 1000) * 1000 - 24 * 60 * 60 * 1000
    const yesterday = new Date(dayAgo).toISOString()

    const late = await change(admin, log, { doneAt: yesterday, quantity: 3, note: 'Late' })
    expect(late.body.log).toMatchObject({
      doneAt: yesterday,
      quantity: 3,
      note: 'Late',
    })

    const back = await change(admin, log, {
      doneAt: null,
      note: null,
      selectedOptionId: null,
    })
    expect(back.body.log).toMatchObject({ note: null, option: null, quantity: 3 })
    expect(Date.now() - new Date(back.body.log.doneAt)).toBeLessThan(60 * 1000)
  })

  test("nobody changes the log of somebody else, and another household's is not found", async () => {
    const member = await newMemberOf(admin)
    const outsider = await newUser('outsider')
    const chore = await newDinner(admin)
    const log = (await logChore(member, chore)).body.log

    expect((await change(admin, log, { quantity: 2 })).status).toBe(403)
    expect((await change(outsider, log, { quantity: 2 })).status).toBe(404)
    expect((await request(app).patch(`/api/logs/${log.id}`).send({})).status).toBe(401)
  })

  test('only for one day after it was made', async () => {
    const chore = await newDinner(admin)
    const log = (await logChore(admin, chore)).body.log

    await pretendLoggedHoursAgo(log, 23)
    expect((await change(admin, log, { quantity: 2 })).status).toBe(200)
    await pretendLoggedHoursAgo(log, 25)
    expect((await change(admin, log, { quantity: 3 })).status).toBe(400)
  })

  test('checks what is sent like a new log, and changes nothing else', async () => {
    const chore = await newDinner(admin)
    const other = await newDinner(await newUser('other'))
    const log = (await logChore(admin, chore)).body.log

    for (const body of [
      { selectedOptionId: other.options[0].id },
      { quantity: 11 },
      { note: 5 },
      { note: 'x'.repeat(501) },
      { doneAt: '2099-01-01T00:00:00Z' },
      { doneAt: '2020-01-01T00:00:00Z' },
    ]) {
      expect((await change(admin, log, body)).status).toBe(400)
    }
    const res = await change(admin, log, { userId: 1, choreId: other.id, requestId: 'x' })
    expect(res.body.log).toEqual(log)
  })

  test('says so when the log is gone', async () => {
    const chore = await newDinner(admin)
    const log = (await logChore(admin, chore)).body.log
    await as(admin).delete(`/api/logs/${log.id}`)

    const res = await change(admin, log, { quantity: 2 })

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This log is gone already.')
  })
})

describe('deleting a log', () => {
  test('you can remove your own log for 30 days after it was typed in', async () => {
    const member = await newMemberOf(admin)
    const chore = await createChore(admin, { name: 'Oops', basePoints: 1 })
    const log = (await logChore(member, chore)).body.log
    await pretendLoggedHoursAgo(log, 30 * 24 - 1)

    const res = await as(member).delete(`/api/logs/${log.id}`)

    expect(res.status).toBe(200)
  })

  test("after 30 days nobody can remove a log, also not the household's owner", async () => {
    const member = await newMemberOf(admin)
    const chore = await createChore(admin, { name: 'Old', basePoints: 1 })
    const log = (await logChore(member, chore)).body.log
    await pretendLoggedHoursAgo(log, 30 * 24 + 1)

    for (const person of [member, admin]) {
      const res = await as(person).delete(`/api/logs/${log.id}`)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('A log can only be removed for 30 days after it was made.')
    }
  })

  test('a wrong day is fixed with a remove and a new log, and every number follows', async () => {
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Mop', basePoints: 3 })
    const wrong = (await logChore(owner, chore)).body.log
    await pretendLoggedHoursAgo(wrong, 5 * 24)
    const numbers = async () => {
      const points = await as(owner).get('/api/household/points?period=all')
      const stats = await as(owner).get('/api/stats?period=all')
      const choreStats = await as(owner).get(`/api/stats/chores/${chore.id}?period=all`)
      const [listed] = (await as(owner).get('/api/chores')).body.chores
      const logs = await as(owner).get('/api/logs/page')
      return {
        points: points.body.members[0].points,
        times: stats.body.chores[0]?.times ?? 0,
        choreTimes: choreStats.body.times,
        lastLoggedAt: listed.lastLoggedAt,
        peopleToday: listed.peopleToday,
        logs: logs.body.logs.length,
      }
    }

    await as(owner).delete(`/api/logs/${wrong.id}`)
    expect(await numbers()).toEqual({
      points: 0,
      times: 0,
      choreTimes: 0,
      lastLoggedAt: null,
      peopleToday: [],
      logs: 0,
    })

    await logLongAgo(owner, chore, { doneAt: '2026-10-03T10:00:00Z' })
    expect(await numbers()).toEqual({
      points: 3,
      times: 1,
      choreTimes: 1,
      lastLoggedAt: '2026-10-03T10:00:00.000Z',
      peopleToday: [],
      logs: 1,
    })
  })

  test('a backdated log can still be undone right after it was typed in', async () => {
    const chore = await createChore(admin, { name: 'Late', basePoints: 1 })
    const log = (await logLongAgo(admin, chore, { doneAt: '2026-09-01T12:00:00Z' })).body.log

    const res = await as(admin).delete(`/api/logs/${log.id}`)

    expect(res.status).toBe(200)
  })

  test("a member can't delete someone else's log, but an admin can", async () => {
    const member = await newMemberOf(admin)
    const chore = await createChore(admin, { name: 'Shared', basePoints: 1 })
    const adminsLog = (await logChore(admin, chore)).body.log
    const membersLog = (await logChore(member, chore)).body.log

    const memberTries = await as(member).delete(`/api/logs/${adminsLog.id}`)
    const adminDoes = await as(admin).delete(`/api/logs/${membersLog.id}`)

    expect(memberTries.status).toBe(403)
    expect(memberTries.body.error).toBe('You can only remove your own logs.')
    expect(adminDoes.status).toBe(200)
  })

  test("another household's log is not found", async () => {
    const outsider = await newUser('outsider')
    const chore = await createChore(admin, { name: 'Ours', basePoints: 1 })
    const log = (await logChore(admin, chore)).body.log

    const res = await as(outsider).delete(`/api/logs/${log.id}`)

    expect(res.status).toBe(404)
  })

  test('a log that is gone already says so', async () => {
    const chore = await createChore(admin, { name: 'Twice', basePoints: 1 })
    const log = (await logChore(admin, chore)).body.log
    await as(admin).delete(`/api/logs/${log.id}`)

    const res = await as(admin).delete(`/api/logs/${log.id}`)

    expect(res.status).toBe(404)
    expect(res.body.error).toBe('This log is gone already.')
  })
})

describe('removing several logs at once', () => {
  const remove = (person, ids) => as(person).post('/api/logs/remove').send({ ids })
  // The ids of these that are still in the household.
  const leftOf = async (owner, logs) => {
    const page = (await as(owner).get('/api/logs/page')).body
    const ids = page.logs.map(({ id }) => id)
    return logs.filter((log) => ids.includes(log.id))
  }

  async function setUp() {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const chore = await createChore(owner, { name: 'Dust', basePoints: 2 })
    const logOf = async (person) => (await logChore(person, chore)).body.log
    return { owner, member, logOf }
  }

  test('a member removes their own, and the points follow', async () => {
    const { owner, member, logOf } = await setUp()
    const logs = [await logOf(member), await logOf(member), await logOf(member)]

    const res = await remove(member, [logs[0].id, logs[2].id])

    expect(res.status).toBe(200)
    expect(await leftOf(owner, logs)).toEqual([logs[1]])
    const { members } = (await as(owner).get('/api/household/points?period=all')).body
    expect(members.find(({ id }) => id === member.id).points).toBe(2)
  })

  test("with someone else's log in it, a member removes none, and an admin all", async () => {
    const { owner, member, logOf } = await setUp()
    const logs = [await logOf(member), await logOf(owner)]
    const ids = logs.map(({ id }) => id)

    const memberTries = await remove(member, ids)
    expect(memberTries.status).toBe(403)
    expect(await leftOf(owner, logs)).toHaveLength(2)

    const ownerDoes = await remove(owner, ids)
    expect(ownerDoes.status).toBe(200)
    expect(await leftOf(owner, logs)).toEqual([])
  })

  test('with one older than 30 days in it, none is removed', async () => {
    const { owner, logOf } = await setUp()
    const logs = [await logOf(owner), await logOf(owner)]
    await pretendLoggedHoursAgo(logs[1], 30 * 24 + 1)

    const res = await remove(
      owner,
      logs.map(({ id }) => id),
    )

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('A log can only be removed for 30 days after it was made.')
    expect(await leftOf(owner, logs)).toHaveLength(2)
  })

  test('one that is gone already is no error, also when all of them are', async () => {
    const { owner, member, logOf } = await setUp()
    const logs = [await logOf(member), await logOf(member)]
    const ids = logs.map(({ id }) => id)
    await as(owner).delete(`/api/logs/${ids[0]}`)

    const first = await remove(member, ids)
    const again = await remove(member, ids)

    expect(first.status).toBe(200)
    expect(again.status).toBe(200)
    expect(await leftOf(owner, logs)).toEqual([])
  })

  test('a log of another household stays, and the answer does not say that it is there', async () => {
    const { owner, logOf } = await setUp()
    const other = await setUp()
    const mine = await logOf(owner)
    const theirs = await other.logOf(other.owner)

    const both = await remove(owner, [mine.id, theirs.id])
    const gone = await remove(owner, [mine.id])

    expect(both.status).toBe(200)
    expect(both.body).toEqual(gone.body)
    expect(await leftOf(owner, [mine])).toEqual([])
    expect(await leftOf(other.owner, [theirs])).toHaveLength(1)
  })

  test('the ids must be a list of 1 to 200 whole numbers', async () => {
    const { owner, logOf } = await setUp()
    const log = await logOf(owner)

    for (const ids of [undefined, 'all', log.id, {}, [], [log.id, '4abc'], [[log.id]], [null]]) {
      expect((await remove(owner, ids)).status).toBe(400)
    }
    const tooMany = await remove(owner, Array(201).fill(log.id))
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error).toBe('You can remove at most 200 logs at once.')
    expect(await leftOf(owner, [log])).toHaveLength(1)
    expect((await remove(owner, Array(200).fill(log.id))).status).toBe(200)
  })

  test('without a login or a household, nothing is removed', async () => {
    const loner = await newAccount('loner')

    const noLogin = await request(app)
      .post('/api/logs/remove')
      .send({ ids: [1] })

    expect(noLogin.status).toBe(401)
    expect((await remove(loner, [1])).status).toBe(403)
  })
})

describe('changing the day of your own log', () => {
  afterEach(() => jest.useRealTimers())

  const move = (person, log, day) => as(person).patch(`/api/logs/${log.id}`).send({ day })

  // Wednesday 6 January 2027, 18:00 in Oslo (UTC+1).
  async function setUp() {
    fakeClock('2027-01-06T17:00:00Z')
    const owner = await newUser('owner')
    const chore = await createChore(owner, { name: 'Mop', basePoints: 3 })
    return { owner, chore }
  }

  test('moves it to noon of that day, keeps the rest, and every number follows', async () => {
    const { owner, chore } = await setUp()
    const log = (await logChore(owner, chore, { quantity: 2, note: 'Twice' })).body.log

    const res = await move(owner, log, '2026-12-31')

    expect(res.status).toBe(200)
    expect(res.body.log).toEqual({
      ...log,
      doneAt: '2026-12-31T11:00:00.000Z',
      updatedAt: expect.any(String),
    })
    const pointsOf = async (period) => {
      const points = await as(owner).get(`/api/household/points?period=${period}`)
      return points.body.members[0].points
    }
    expect(await pointsOf('week')).toBe(0)
    expect(await pointsOf('lastWeek')).toBe(6)
    const winners = await as(owner).get('/api/household/winners')
    expect(winners.body.months[0]).toMatchObject({ month: '2026-12', winners: [{ id: owner.id }] })
    const streaks = await as(owner).get('/api/household/streaks')
    expect(streaks.body.members[0].streak).toBe(0)
    const { chores } = (await as(owner).get('/api/chores')).body
    expect(chores[0]).toMatchObject({ peopleToday: [], lastLoggedAt: '2026-12-31T11:00:00.000Z' })
  })

  test('back on the day that it was typed in, it has that time again', async () => {
    const { owner, chore } = await setUp()
    const log = (await logChore(owner, chore)).body.log
    await move(owner, log, '2027-01-05')
    fakeClock('2027-01-06T20:00:00Z')

    const res = await move(owner, log, '2027-01-06')

    expect(res.body.log.doneAt).toBe(log.createdAt)
  })

  test('from an earlier day to today, it has the time of now', async () => {
    const { owner, chore } = await setUp()
    const log = (await logChore(owner, chore)).body.log
    fakeClock('2027-01-07T08:00:00Z')

    const res = await move(owner, log, '2027-01-07')

    const time = new Date(res.body.log.doneAt).getTime()
    expect(Math.abs(time - Date.now())).toBeLessThan(60 * 1000)
  })

  test('its own day changes nothing, also not the time', async () => {
    const { owner, chore } = await setUp()
    const body = { doneAt: '2027-01-04T07:30:00Z' }
    const log = (await logChore(owner, chore, body)).body.log

    const res = await move(owner, log, '2027-01-04')

    expect(res.status).toBe(200)
    expect(res.body.log.doneAt).toBe('2027-01-04T07:30:00.000Z')
  })

  test('refuses tomorrow, over 30 days back and what is not a day, in the days of the household', async () => {
    // 00:30 on Thursday 7 January in Oslo. In UTC it is still the 6th.
    const { owner, chore } = await setUp()
    fakeClock('2027-01-06T23:30:00Z')
    const log = (await logChore(owner, chore)).body.log

    const tomorrow = await move(owner, log, '2027-01-08')
    const tooOld = await move(owner, log, '2026-12-07')
    const oldest = await move(owner, log, '2026-12-08')

    expect(tomorrow.status).toBe(400)
    expect(tomorrow.body.error).toBe('Pick a day that is not in the future.')
    expect(tooOld.status).toBe(400)
    expect(tooOld.body.error).toBe('You can log a chore at most 30 days back.')
    expect(oldest.status).toBe(200)
    for (const day of [null, '', 5, '2027-02-30', '2027-01-05T12:00:00Z', ['2027-01-05']]) {
      const res = await move(owner, log, day)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('day must be a date like 2026-12-29.')
    }
  })

  test('only for your own log: not as an admin, and not from another household', async () => {
    const member = await newMemberOf(admin)
    const outsider = await newUser('outsider')
    const chore = await createChore(admin, { name: 'Mine', basePoints: 1 })
    const log = (await logChore(member, chore)).body.log
    const today = log.doneAt.slice(0, 10)

    const byAdmin = await move(admin, log, today)
    const byOutsider = await move(outsider, log, today)
    const noLogin = await request(app).patch(`/api/logs/${log.id}`).send({ day: today })

    expect(byAdmin.status).toBe(403)
    expect(byAdmin.body.error).toBe('You can only change your own logs.')
    expect(byOutsider.status).toBe(404)
    expect(noLogin.status).toBe(401)
  })

  test('for 30 days after it was typed in, and not when it is gone', async () => {
    const chore = await createChore(admin, { name: 'Old', basePoints: 1 })
    const old = (await logChore(admin, chore)).body.log
    const gone = (await logChore(admin, chore)).body.log
    const today = old.doneAt.slice(0, 10)
    await pretendLoggedHoursAgo(old, 30 * 24 + 1)
    await as(admin).delete(`/api/logs/${gone.id}`)

    const oldRes = await move(admin, old, today)
    const goneRes = await move(admin, gone, today)

    expect(oldRes.status).toBe(400)
    expect(oldRes.body.error).toBe('A log can only be changed for 30 days after it was made.')
    expect(goneRes.status).toBe(404)
    expect(goneRes.body.error).toBe('This log is gone already.')
  })

  test('a day goes alone: with any other field, nothing changes', async () => {
    const chore = await createChore(admin, { name: 'Both', basePoints: 1 })
    const log = (await logChore(admin, chore)).body.log
    const day = log.doneAt.slice(0, 10)

    for (const other of [
      { quantity: 2 },
      { note: null },
      { selectedOptionId: null },
      { doneAt: null },
      { roomIds: [] },
    ]) {
      const res = await as(admin)
        .patch(`/api/logs/${log.id}`)
        .send({ day, ...other })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Send day with no other field.')
    }
    const { logs } = (await as(admin).get('/api/logs/page')).body
    expect(logs.find(({ id }) => id === log.id)).toEqual(log)
  })

  test('after one day only the day can change, and after 30 days nothing', async () => {
    const chore = await createChore(admin, { name: 'Limits', basePoints: 1 })
    const log = (await logChore(admin, chore)).body.log
    const day = log.doneAt.slice(0, 10)
    const correct = () => as(admin).patch(`/api/logs/${log.id}`).send({ quantity: 2 })

    await pretendLoggedHoursAgo(log, 25)
    const lateAmount = await correct()
    const lateDay = await move(admin, log, day)
    await pretendLoggedHoursAgo(log, 30 * 24 - 1)
    const lastDay = await move(admin, log, day)
    await pretendLoggedHoursAgo(log, 30 * 24 + 1)
    const tooLate = await move(admin, log, day)

    expect(lateAmount.status).toBe(400)
    expect(lateAmount.body.error).toBe('A log can only be changed for one day after it was made.')
    expect(lateDay.status).toBe(200)
    expect(lateDay.body.log.quantity).toBe(1)
    expect(lastDay.status).toBe(200)
    expect(tooLate.status).toBe(400)
    expect(tooLate.body.error).toBe('A log can only be changed for 30 days after it was made.')
  })

  test('works for an archived chore, and a dish or an amount does not', async () => {
    const chore = await createChore(admin, { name: 'Archived', basePoints: 1 })
    const log = (await logChore(admin, chore)).body.log
    await as(admin).patch(`/api/chores/${chore.id}/archive`)

    const moved = await move(admin, log, log.doneAt.slice(0, 10))
    const corrected = await as(admin).patch(`/api/logs/${log.id}`).send({ quantity: 2 })

    expect(moved.status).toBe(200)
    expect(moved.body).toHaveProperty('sameDay')
    expect(corrected.status).toBe(404)
  })
})

describe('at most 200 logs a person for one day', () => {
  // Wednesday 30 December 2026, 13:00 in Oslo.
  beforeEach(() => fakeClock('2026-12-30T12:00:00Z'))
  afterEach(() => jest.useRealTimers())

  const REFUSED = 'You have 200 logs on that day already, the most that one person can have.'

  // The first minute and the last hour of Monday 28 December in Oslo.
  async function fillMonday(user, chore, count) {
    const times = ['2026-12-27T23:00:00Z', '2026-12-28T22:30:00Z']
    await Log.bulkCreate(
      Array.from({ length: count }, (_, index) => ({
        choreId: chore.id,
        userId: user.id,
        doneAt: new Date(times[index % 2]),
      })),
    )
  }

  test('the 201st is refused, and another day or person is not', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    await fillMonday(owner, chore, 199)
    const monday = { doneAt: '2026-12-28T11:00:00Z', requestId: 'the-last-one' }

    expect((await logChore(owner, chore, monday)).status).toBe(201)
    const refused = await logChore(owner, chore, { doneAt: monday.doneAt })

    expect(refused.status).toBe(400)
    expect(refused.body.error).toBe(REFUSED)
    // A second try of the last one still gets its answer.
    expect((await logChore(owner, chore, monday)).status).toBe(201)
    expect((await logChore(owner, chore)).status).toBe(201)
    expect((await logChore(member, chore, { doneAt: monday.doneAt })).status).toBe(201)
    expect(await Log.count({ where: { userId: owner.id } })).toBe(201)
  })

  test('no log moves to a full day, and one of that day can still change', async () => {
    const owner = await newUser()
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    await fillMonday(owner, chore, 199)
    const last = (await logChore(owner, chore, { doneAt: '2026-12-28T11:00:00Z' })).body.log
    const today = (await logChore(owner, chore)).body.log
    const change = (log, body) => as(owner).patch(`/api/logs/${log.id}`).send(body)

    const moved = await change(today, { day: '2026-12-28' })
    expect(moved.status).toBe(400)
    expect(moved.body.error).toBe(REFUSED)
    expect((await change(today, { doneAt: '2026-12-28T11:00:00Z' })).status).toBe(400)
    expect((await change(last, { doneAt: '2026-12-28T12:00:00Z' })).status).toBe(200)
    expect((await change(last, { day: '2026-12-29' })).status).toBe(200)
  })
})

// The answer to a log names another log of that chore on that day, so the app
// can say "Maya did it too, at 18:20".
describe('another log of the same chore on the same day', () => {
  test('is null for the first log of a day', async () => {
    const chore = await createChore(admin, { name: 'First', basePoints: 1 })
    await logLongAgo(admin, chore, { doneAt: '2026-09-01T12:00:00Z' })

    const res = await logLongAgo(admin, chore, { doneAt: '2026-09-02T12:00:00Z' })

    expect(res.body.sameDay).toBeNull()
  })

  test("is someone else's last one, before the person's own", async () => {
    const maya = await newMemberOf(admin, 'Maya')
    const chore = await createChore(admin, { name: 'Wash the car', basePoints: 1 })
    await logLongAgo(maya, chore, { doneAt: '2026-09-01T08:00:00Z' })
    await logLongAgo(maya, chore, { doneAt: '2026-09-01T09:00:00Z' })
    await logLongAgo(admin, chore, { doneAt: '2026-09-01T10:00:00Z' })

    const res = await logLongAgo(admin, chore, { doneAt: '2026-09-01T11:00:00Z' })

    expect(res.body.sameDay).toEqual({
      people: [{ id: maya.id, username: 'Maya' }],
      doneAt: '2026-09-01T09:00:00.000Z',
      myLastAt: '2026-09-01T10:00:00.000Z',
    })
  })

  test('has everyone else who did it that day once, the last one first', async () => {
    const jonas = await newMemberOf(admin, 'Jonas')
    const linn = await newMemberOf(admin, 'Linn')
    const chore = await createChore(admin, { name: 'Walk the dog', basePoints: 1 })
    await logLongAgo(linn, chore, { doneAt: '2026-09-01T07:00:00Z' })
    await logLongAgo(jonas, chore, { doneAt: '2026-09-01T08:00:00Z' })
    await logLongAgo(linn, chore, { doneAt: '2026-09-01T09:00:00Z' })

    const res = await logLongAgo(admin, chore, { doneAt: '2026-09-01T11:00:00Z' })

    expect(res.body.sameDay.people).toEqual([
      { id: linn.id, username: 'Linn' },
      { id: jonas.id, username: 'Jonas' },
    ])
  })

  test('two people with the same name are two', async () => {
    const [first, second] = [await newMemberOf(admin, 'Kim'), await newMemberOf(admin, 'Kim')]
    const chore = await createChore(admin, { name: 'Empty the bin', basePoints: 1 })
    await logLongAgo(first, chore, { doneAt: '2026-09-01T07:00:00Z' })
    await logLongAgo(second, chore, { doneAt: '2026-09-01T08:00:00Z' })

    const res = await logLongAgo(admin, chore, { doneAt: '2026-09-01T11:00:00Z' })

    expect(res.body.sameDay.people).toEqual([
      { id: second.id, username: 'Kim' },
      { id: first.id, username: 'Kim' },
    ])
  })

  test("is the person's own when nobody else did it", async () => {
    const chore = await createChore(admin, { name: 'Alone', basePoints: 1 })
    await logLongAgo(admin, chore, { doneAt: '2026-09-01T10:00:00Z' })

    const res = await logLongAgo(admin, chore, { doneAt: '2026-09-01T11:00:00Z' })

    expect(res.body.sameDay).toEqual({
      people: [],
      doneAt: '2026-09-01T10:00:00.000Z',
      myLastAt: '2026-09-01T10:00:00.000Z',
    })
  })

  test("counts the day in the household's time zone", async () => {
    const chore = await createChore(admin, { name: 'Midnight', basePoints: 1 })
    // Oslo is 2 hours ahead in September: 23:30 on 1 Sep and 00:30 on 2 Sep.
    await logLongAgo(admin, chore, { doneAt: '2026-09-01T21:30:00Z' })

    const nextDay = await logLongAgo(admin, chore, { doneAt: '2026-09-01T22:30:00Z' })
    const sameDay = await logLongAgo(admin, chore, { doneAt: '2026-09-02T21:00:00Z' })

    expect(nextDay.body.sameDay).toBeNull()
    expect(sameDay.body.sameDay.doneAt).toBe('2026-09-01T22:30:00.000Z')
  })
})
