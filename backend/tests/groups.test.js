const {
  app,
  request,
  loginOf,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createTask,
  complete,
  completeLongAgo,
  sendDuring,
  fakeClock,
} = require('./helpers')
const groupService = require('../services/group')
const { User, Group, Category, Task, TaskOption, TaskCompletion } = require('../models')

async function me(user) {
  return (await as(user).get('/api/auth/me')).body.user
}

function join(user, inviteCode) {
  return as(user).post('/api/group/join').send({ inviteCode })
}

// The last one says that they know it deletes the household.
function leaveForGood(user) {
  return as(user).post('/api/group/leave').send({ deletesHousehold: true })
}

function setRole(owner, member, role) {
  return as(owner).patch(`/api/group/members/${member.id}/role`).send({ role })
}

describe('creating a household', () => {
  test('makes you its owner, with an invite code and a time zone', async () => {
    const user = await newAccount('alp')

    const res = await as(user)
      .post('/api/group')
      .send({ name: '  Home  ', timeZone: 'Europe/Oslo' })
    const after = await me(user)

    expect(res.status).toBe(201)
    expect(res.body.group).toMatchObject({
      name: 'Home',
      timeZone: 'Europe/Oslo',
    })
    // Consonants and the digits 2 and 5 to 9: no vowels, no Y, no 0, 1, 3 or 4.
    expect(res.body.group.inviteCode).toMatch(/^[CDFHJKLMNPQRTVWX256789]{8}$/)
    expect(after).toMatchObject({ groupId: res.body.group.id, role: 'owner' })
  })

  test('the time zone is UTC when none is given', async () => {
    const user = await newAccount()

    const res = await as(user).post('/api/group').send({ name: 'Home' })

    expect(res.body.group.timeZone).toBe('UTC')
  })

  test('needs a name, and a real time zone', async () => {
    const user = await newAccount()

    const results = await Promise.all([
      as(user).post('/api/group').send({}),
      as(user).post('/api/group').send({ name: '   ' }),
      as(user).post('/api/group').send({ name: 5 }),
      as(user).post('/api/group').send({ name: 'Home', timeZone: 'Mars/Base' }),
    ])

    expect(results.map((r) => r.status)).toEqual([400, 400, 400, 400])
    expect((await me(user)).groupId).toBe(null)
  })

  test('with starterChores, it starts with the 29 basic chores', async () => {
    const user = await newAccount()

    await as(user).post('/api/group').send({ name: 'Home', starterChores: true })
    const tasks = (await as(user).get('/api/tasks')).body.tasks
    const categories = (await as(user).get('/api/categories')).body.categories
    const meals = tasks.filter((task) => /^Make (breakfast|lunch|dinner)$/.test(task.name))
    const fix = tasks.find((task) => task.name === 'Fix something')

    expect(tasks).toHaveLength(29)
    expect(categories.map((c) => c.name).sort()).toEqual([
      'Bathroom',
      'Cleaning',
      'Kitchen',
      'Laundry',
      'Shopping',
      'Trash',
    ])
    // Three meal chores, as the API sorts them, with no dishes yet: the dishes differ
    // per home, so members add them. Dinner has its 15 kinds.
    expect(
      meals.map((m) => [
        m.name,
        m.basePoints,
        m.hasOptions,
        m.membersAddOptions,
        m.options.length,
        m.category.name,
      ]),
    ).toEqual([
      ['Make breakfast', 1, true, true, 0, 'Kitchen'],
      ['Make dinner', 3, true, true, 15, 'Kitchen'],
      ['Make lunch', 1, true, true, 0, 'Kitchen'],
    ])
    expect(fix).toMatchObject({ category: null, requiresComment: true })
    expect(tasks.find((task) => task.name === 'Bills and bookings')).toMatchObject({
      category: null,
      basePoints: 2,
      priority: 'low',
      roomScope: 'none',
    })
  })

  test('without starterChores, it starts with no chores', async () => {
    const user = await newAccount()

    await as(user).post('/api/group').send({ name: 'Home' })
    const tasks = (await as(user).get('/api/tasks')).body.tasks

    expect(tasks).toEqual([])
  })

  test.each([
    { pets: ['cat'], chores: ['Clean the litter box', 'Feed the pet'] },
    { pets: ['dog'], chores: ['Feed the pet', 'Walk the dog'] },
    { pets: ['other'], chores: ['Feed the pet'] },
    { pets: ['dog', 'cat'], chores: ['Clean the litter box', 'Feed the pet', 'Walk the dog'] },
    { pets: [], chores: [] },
  ])('with the pets $pets, a category Pets has only their chores', async ({ pets, chores }) => {
    const user = await newAccount()

    await as(user).post('/api/group').send({ name: 'Home', pets })
    const { tasks } = (await as(user).get('/api/tasks')).body

    expect(tasks.map((task) => task.name)).toEqual(chores)
    expect(tasks.every((task) => task.category.name === 'Pets')).toBe(true)
  })

  test('the chores of a pet come on top of the common ones', async () => {
    const user = await newAccount()

    await as(user)
      .post('/api/group')
      .send({ name: 'Home', starterChores: true, pets: ['cat'] })

    expect((await as(user).get('/api/tasks')).body.tasks).toHaveLength(31)
  })

  test.each([['cat'], [['fish']], [[null]], [null], [{ cat: true }]])(
    'refuses pets that are no list of known ones: %j',
    async (pets) => {
      const user = await newAccount()

      const res = await as(user).post('/api/group').send({ name: 'Home', pets })

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('pets must be a list of: cat, dog, other.')
    },
  )

  test('starterChores must be true or false', async () => {
    const user = await newAccount()

    const res = await as(user).post('/api/group').send({ name: 'Home', starterChores: 'yes' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('starterChores must be true or false.')
    expect((await me(user)).groupId).toBe(null)
  })

  test('is not possible while you are in a household', async () => {
    const owner = await newUser()

    const res = await as(owner).post('/api/group').send({ name: 'Second' })

    expect(res.status).toBe(400)
  })
})

describe('without a household', () => {
  test('tasks, categories, completions and the household answer 403', async () => {
    const user = await newAccount()

    const results = await Promise.all([
      as(user).get('/api/tasks'),
      as(user).post('/api/tasks').send({ name: 'Dishes', basePoints: 1 }),
      as(user).get('/api/categories'),
      as(user).get('/api/completions/page'),
      as(user).get('/api/completions?days=30'),
      as(user).get('/api/group'),
      as(user).get('/api/group/points'),
      as(user).post('/api/group/leave'),
    ])

    for (const res of results) {
      expect(res.status).toBe(403)
      expect(res.body.error).toBe('Create or join a household first.')
    }
  })
})

describe('seeing the household', () => {
  test('lists the members with their roles and colors', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'kid')

    const res = await as(member).get('/api/group')

    expect(res.status).toBe(200)
    expect(res.body.group.members).toEqual([
      { id: owner.id, username: 'owner', role: 'owner', color: 'blue' },
      { id: member.id, username: 'kid', role: 'member', color: 'green' },
    ])
  })

  test('only admins see the invite code', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const asOwner = await as(owner).get('/api/group')
    const asMember = await as(member).get('/api/group')

    expect(asOwner.body.group.inviteCode).toBe(owner.inviteCode)
    expect(asMember.body.group.inviteCode).toBe(null)
  })

  // Their request passed the login check just before the removal, and reads the household after it.
  test('an admin who was removed at this moment does not get the new code', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    await setRole(owner, admin, 'admin')
    await as(owner).delete(`/api/group/members/${admin.id}`)

    const late = groupService.getGroup({ id: admin.id, groupId: owner.groupId, role: 'admin' })

    await expect(late).rejects.toMatchObject({ status: 403 })
  })
})

describe('changing the household', () => {
  test('an admin can rename it and change its time zone', async () => {
    const owner = await newUser()

    const res = await as(owner)
      .patch('/api/group')
      .send({ name: 'The flat', timeZone: 'America/New_York' })

    expect(res.status).toBe(200)
    expect(res.body.group).toMatchObject({
      name: 'The flat',
      timeZone: 'America/New_York',
    })
  })

  test('saves a time zone in its real spelling, whatever the letter case', async () => {
    const owner = await newUser()

    const res = await as(owner).patch('/api/group').send({ timeZone: 'europe/oslo' })

    expect(res.status).toBe(200)
    expect(res.body.group.timeZone).toBe('Europe/Oslo')
  })

  test('refuses a blank name or a fake time zone', async () => {
    const owner = await newUser()

    const blank = await as(owner).patch('/api/group').send({ name: ' ' })
    const fake = await as(owner).patch('/api/group').send({ timeZone: 'Nowhere' })

    expect(blank.status).toBe(400)
    expect(fake.status).toBe(400)
  })

  test("refuses an empty time zone with the app's own message", async () => {
    const owner = await newUser()

    const res = await as(owner).patch('/api/group').send({ timeZone: null })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('The time zone is required and must be text.')
  })

  test("a member can't change it or renew the code", async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const rename = await as(member).patch('/api/group').send({ name: 'Mine' })
    const renew = await as(member).post('/api/group/invite-code')

    expect(rename.status).toBe(403)
    expect(renew.status).toBe(403)
  })

  test('an admin can hide the points and show them again, and they count on all the same', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    await setRole(owner, admin, 'admin')
    const member = await newMemberOf(owner, 'kid')
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2, priority: 'low' })
    await complete(member, task)
    const atStart = await me(member)

    const off = await as(admin).patch('/api/group').send({ pointsHidden: true })
    const whileOff = await me(member)
    // 2 points for each log, also for one while they are hidden.
    await complete(member, task)
    const renamed = await as(owner).patch('/api/group').send({ name: 'The flat' })
    const on = await as(owner).patch('/api/group').send({ pointsHidden: false })
    const points = await as(member).get('/api/group/points?period=all')

    expect(atStart.group.pointsHidden).toBe(false)
    expect(off.status).toBe(200)
    expect(off.body.group.pointsHidden).toBe(true)
    expect(whileOff.group.pointsHidden).toBe(true)
    expect(renamed.body.group.pointsHidden).toBe(true)
    expect(on.body.group.pointsHidden).toBe(false)
    expect(points.body.members[0]).toMatchObject({ id: member.id, points: 4 })
  })

  test('only an admin can hide the points, and only with true or false', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const asMember = await as(member).patch('/api/group').send({ pointsHidden: true })
    const asText = await as(owner).patch('/api/group').send({ pointsHidden: 'false' })
    const asNull = await as(owner).patch('/api/group').send({ pointsHidden: null })

    expect(asMember.status).toBe(403)
    expect(asText.status).toBe(400)
    expect(asText.body.error).toBe('pointsHidden must be true or false.')
    expect(asNull.status).toBe(400)
    expect((await me(owner)).group.pointsHidden).toBe(false)
  })

  test('a new invite code makes the old one stop working', async () => {
    const owner = await newUser()
    const stranger = await newAccount()

    const res = await as(owner).post('/api/group/invite-code')
    const withOld = await join(stranger, owner.inviteCode)
    const withNew = await join(stranger, res.body.inviteCode)

    expect(res.body.inviteCode).not.toBe(owner.inviteCode)
    expect(withOld.status).toBe(404)
    expect(withNew.status).toBe(200)
  })
})

describe('joining a household', () => {
  test('its name shows for a working code without a login, and nothing else', async () => {
    const owner = await newUser('owner')

    const res = await request(app).get(`/api/group/invite/${owner.inviteCode.toLowerCase()}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ household: { name: "owner's home", isMine: false } })
  })

  test('the invite says if it is my own household', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const stranger = await newUser('stranger')
    const isMine = async (user) =>
      (await as(user).get(`/api/group/invite/${owner.inviteCode}`)).body.household.isMine

    expect(await isMine(member)).toBe(true)
    expect(await isMine(stranger)).toBe(false)
  })

  test('works with a code that is written in two halves', async () => {
    const owner = await newUser('owner')
    const joiner = await newAccount('joiner')
    const { inviteCode } = owner

    const res = await join(joiner, ` ${inviteCode.slice(0, 4)} - ${inviteCode.slice(4)}`)

    expect(res.status).toBe(200)
    expect((await me(joiner)).groupId).toBe(owner.groupId)
  })

  test('works with an older code, with letters that new codes do not have', async () => {
    const owner = await newUser('owner')
    const joiner = await newAccount('joiner')
    await Group.update({ inviteCode: 'BGSZBGSZ' }, { where: { id: owner.groupId } })

    const res = await join(joiner, 'bgszbgsz')
    await leaveForGood(joiner)
    await leaveForGood(owner)

    expect(res.status).toBe(200)
  })

  test('its name does not show for a wrong, replaced or closed code', async () => {
    const owner = await newUser('owner')
    const oldCode = owner.inviteCode
    const newCode = (await as(owner).post('/api/group/invite-code')).body.inviteCode
    const nameBehind = (code) => request(app).get(`/api/group/invite/${encodeURIComponent(code)}`)

    expect((await nameBehind(newCode)).status).toBe(200)
    await leaveForGood(owner)

    for (const code of [oldCode, newCode, 'ZZZZZZZZ', '%', 'null', '<img src=x>']) {
      const res = await nameBehind(code)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'No household has this invite code.' })
    }
  })

  test('with its invite code makes you a member', async () => {
    const owner = await newUser()
    const joiner = await newAccount()

    // Typed in lower case with spaces around it.
    const res = await join(joiner, ` ${owner.inviteCode.toLowerCase()} `)
    const after = await me(joiner)

    expect(res.status).toBe(200)
    expect(after).toMatchObject({ groupId: owner.groupId, role: 'member' })
  })

  test('an older code with vowels and 0, 1, 3 or 4 still works', async () => {
    const owner = await newUser()
    const joiner = await newAccount()
    // Codes made before the vowels and those digits were dropped.
    const oldCode = `AE${String(owner.groupId).padStart(6, '0')}`
    await Group.update({ inviteCode: oldCode }, { where: { id: owner.groupId } })

    const res = await join(joiner, oldCode.toLowerCase())
    const after = await me(joiner)

    expect(res.status).toBe(200)
    expect(after).toMatchObject({ groupId: owner.groupId, role: 'member' })
  })

  test('needs a real code', async () => {
    const joiner = await newAccount()

    const wrong = await join(joiner, 'ZZZZZZZZ')
    const missing = await join(joiner, undefined)
    const notText = await join(joiner, 12345678)

    expect(wrong.status).toBe(404)
    expect(missing.status).toBe(400)
    expect(notText.status).toBe(400)
  })

  test('is not possible while you are in a household', async () => {
    const owner = await newUser()
    const other = await newUser()

    const own = await join(owner, owner.inviteCode)
    const another = await join(owner, other.inviteCode)

    expect(own.status).toBe(400)
    expect(another.status).toBe(400)
    expect((await me(owner)).groupId).toBe(owner.groupId)
  })
})

describe('joining another household, out of the one you are in', () => {
  // The person says that they leave. more: { deletesHousehold: true } for the last one.
  function move(user, inviteCode, more) {
    return as(user)
      .post('/api/group/join')
      .send({ inviteCode, leavesHousehold: true, ...more })
  }

  const FOR_GOOD = { deletesHousehold: true }

  test('a member moves; their logs stay in the old one', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    await complete(member, task)
    const friend = await newUser('friend')

    const res = await move(member, friend.inviteCode)

    expect(res.status).toBe(200)
    expect(res.body.group.name).toBe("friend's home")
    expect(await me(member)).toMatchObject({ groupId: friend.groupId, role: 'member' })
    expect(await TaskCompletion.count({ where: { taskId: task.id } })).toBe(1)
  })

  test('an admin is only a member in the new one', async () => {
    const owner = await newUser('owner')
    const admin = await newMemberOf(owner)
    await setRole(owner, admin, 'admin')
    const friend = await newUser('friend')

    await move(admin, friend.inviteCode)

    expect(await me(admin)).toMatchObject({ groupId: friend.groupId, role: 'member' })
  })

  test('the last one must say that the old one is deleted', async () => {
    const alone = await newUser('alone')
    const friend = await newUser('friend')

    const unsaid = await move(alone, friend.inviteCode)

    expect(unsaid.status).toBe(409)
    expect(await me(alone)).toMatchObject({ groupId: alone.groupId, role: 'owner' })

    const said = await move(alone, friend.inviteCode, FOR_GOOD)

    expect(said.status).toBe(200)
    expect(await me(alone)).toMatchObject({ groupId: friend.groupId, role: 'member' })
    expect(await Group.count({ where: { id: alone.groupId } })).toBe(0)
  })

  test('an owner with others hands over first', async () => {
    const owner = await newUser('owner')
    await newMemberOf(owner)
    const friend = await newUser('friend')

    const res = await move(owner, friend.inviteCode, FOR_GOOD)

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('You own this household. Make another member the owner first.')
    expect(await me(owner)).toMatchObject({ groupId: owner.groupId, role: 'owner' })
  })

  test('a wrong or an old code leaves the old one as it was', async () => {
    const alone = await newUser('alone')
    const task = await createTask(alone, { name: 'Dishes', basePoints: 1 })
    const friend = await newUser('friend')
    await as(friend).post('/api/group/invite-code')

    for (const code of ['ZZZZZZZZ', friend.inviteCode]) {
      expect((await move(alone, code, FOR_GOOD)).status).toBe(404)
    }

    expect(await me(alone)).toMatchObject({ groupId: alone.groupId, role: 'owner' })
    expect(await Task.count({ where: { id: task.id } })).toBe(1)
  })

  test('a code that changes at that moment leaves the old one as it was', async () => {
    const alone = await newUser('alone')
    const friend = await newUser('friend')

    const res = await sendDuring(
      friend.groupId,
      (transaction) =>
        Group.update({ inviteCode: null }, { where: { id: friend.groupId }, transaction }),
      () => move(alone, friend.inviteCode, FOR_GOOD),
    )

    expect(res.status).toBe(404)
    expect(await me(alone)).toMatchObject({ groupId: alone.groupId, role: 'owner' })
  })

  test('the code of your own household never deletes it, also on a second try', async () => {
    const alone = await newUser('alone')
    const friend = await newUser('friend')

    expect((await move(alone, alone.inviteCode, FOR_GOOD)).status).toBe(400)
    expect(await me(alone)).toMatchObject({ groupId: alone.groupId, role: 'owner' })

    await move(alone, friend.inviteCode, FOR_GOOD)
    const again = await move(alone, friend.inviteCode, FOR_GOOD)

    expect(again.status).toBe(400)
    expect(again.body.error).toBe('You are already in this household.')
    expect((await me(alone)).groupId).toBe(friend.groupId)
  })

  test('joins also someone who was removed a moment ago', async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner)
    const friend = await newUser('friend')

    const res = await sendDuring(
      owner.groupId,
      (transaction) =>
        User.update({ groupId: null, role: null }, { where: { id: member.id }, transaction }),
      () => move(member, friend.inviteCode),
    )

    expect(res.status).toBe(200)
    expect((await me(member)).groupId).toBe(friend.groupId)
  })

  test('needs true or false, not text', async () => {
    const alone = await newUser('alone')
    const friend = await newUser('friend')

    const res = await as(alone)
      .post('/api/group/join')
      .send({ inviteCode: friend.inviteCode, leavesHousehold: 'false', deletesHousehold: true })

    expect(res.status).toBe(400)
    expect((await me(alone)).groupId).toBe(alone.groupId)
  })

  test('is not possible from a trial', async () => {
    const friend = await newUser('friend')
    const opened = await request(app).post('/api/auth/trial').send({ timeZone: 'Europe/Oslo' })
    const visitor = loginOf(opened)
    const { groupId } = await me(visitor)

    const res = await move(visitor, friend.inviteCode, FOR_GOOD)

    expect(res.status).toBe(403)
    expect((await me(visitor)).groupId).toBe(groupId)
  })

  // Each round would wait forever, or fail with a deadlock, if each locked their own home first.
  test('two people who swap homes at the same moment both get there', async () => {
    const north = await newUser('north')
    const south = await newUser('south')
    const nils = await newMemberOf(north, 'nils')
    const sara = await newMemberOf(south, 'sara')

    for (let round = 0; round < 6; round++) {
      const [nilsTo, saraTo] = round % 2 === 0 ? [south, north] : [north, south]
      const answers = await Promise.all([
        move(nils, nilsTo.inviteCode),
        move(sara, saraTo.inviteCode),
      ])

      expect(answers.map(({ status }) => status)).toEqual([200, 200])
      expect((await me(nils)).groupId).toBe(nilsTo.groupId)
      expect((await me(sara)).groupId).toBe(saraTo.groupId)
    }
  })

  test('two people who are alone and swap at the same moment end up in one home', async () => {
    const north = await newUser('north')
    const south = await newUser('south')

    const answers = await Promise.all([
      move(north, south.inviteCode, FOR_GOOD),
      move(south, north.inviteCode, FOR_GOOD),
    ])

    // The first one deletes the home that the other one wants.
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 404])
    const home = (await me(north)).groupId
    expect(home).not.toBeNull()
    expect((await me(south)).groupId).toBe(home)
  })
})

describe('leaving a household', () => {
  test('a member leaves and is in no household; their logs stay', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    await complete(member, task)

    const res = await as(member).post('/api/group/leave')
    const after = await me(member)
    const logs = await TaskCompletion.count({ where: { userId: member.id } })

    expect(res.status).toBe(200)
    expect(after).toMatchObject({ groupId: null, role: null })
    expect(logs).toBe(1)
  })

  test("the owner can't leave while others are in it", async () => {
    const owner = await newUser()
    await newMemberOf(owner)

    const res = await leaveForGood(owner)

    expect(res.status).toBe(400)
    expect((await me(owner)).role).toBe('owner')
  })

  // How much of a household the database still holds.
  async function rowsOf(groupId, taskIds) {
    return {
      households: await Group.count({ where: { id: groupId } }),
      categories: await Category.count({ where: { groupId } }),
      chores: await Task.count({ where: { id: taskIds } }),
      names: await TaskOption.count({ where: { taskId: taskIds } }),
      logs: await TaskCompletion.count({ where: { taskId: taskIds } }),
    }
  }
  const NOTHING = { households: 0, categories: 0, chores: 0, names: 0, logs: 0 }

  test('the last one out deletes it, with its chores, lists, logs and notes, also those of who left before', async () => {
    const owner = await newAccount()
    const created = await as(owner)
      .post('/api/group')
      .send({ name: 'Home', timeZone: 'Europe/Oslo', starterChores: true })
    owner.groupId = created.body.group.id
    owner.inviteCode = created.body.group.inviteCode
    const member = await newMemberOf(owner)
    const { tasks } = (await as(owner).get('/api/tasks')).body
    const dinner = tasks.find((task) => task.name === 'Make dinner')
    await as(member).post(`/api/tasks/${dinner.id}/options`).send({ label: 'Köfte' })
    await complete(owner, dinner, { comment: 'With rice' })
    await complete(member, dinner)
    const taskIds = tasks.map((task) => task.id)
    await as(member).post('/api/group/leave')

    // Someone is still in it: nothing goes.
    expect(await rowsOf(owner.groupId, taskIds)).toMatchObject({ households: 1, logs: 2 })

    const stranger = await newAccount()
    const res = await leaveForGood(owner)

    expect(res.status).toBe(200)
    expect(await rowsOf(owner.groupId, taskIds)).toEqual(NOTHING)
    expect((await join(stranger, owner.inviteCode)).status).toBe(404)
    // Both people keep their account.
    expect(await me(owner)).toMatchObject({ groupId: null, role: null, group: null })
    expect((await me(member)).id).toBe(member.id)
  })

  test('it takes nothing of another household, also not the logs of the same person there', async () => {
    const owner = await newUser()
    const mover = await newMemberOf(owner)
    const oldTask = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    await complete(mover, oldTask)
    await as(mover).post('/api/group/leave')
    const created = await as(mover).post('/api/group').send({ name: 'New', starterChores: true })

    expect((await leaveForGood(mover)).status).toBe(200)

    expect(await Group.count({ where: { id: created.body.group.id } })).toBe(0)
    expect(await rowsOf(owner.groupId, [oldTask.id])).toMatchObject({ households: 1, logs: 1 })
  })

  test('someone who is the last one only since a moment is told first, and nothing goes', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    await as(owner).post(`/api/group/members/${member.id}/make-owner`)
    await as(owner).post('/api/group/leave')

    const leave = await as(member).post('/api/group/leave')
    const deleted = await as(member)
      .delete('/api/auth/me')
      .send({ currentPassword: member.password })

    for (const res of [leave, deleted]) {
      expect(res.status).toBe(409)
      expect(res.body.error).toBe(
        "You are the last one in tester's home now. Nothing is deleted yet.",
      )
    }
    expect(await me(member)).toMatchObject({ groupId: owner.groupId, role: 'owner' })
    expect((await leaveForGood(member)).status).toBe(200)
  })

  test('two people who leave at the same moment: the owner waits for the member, and nothing stays halfway', async () => {
    for (let round = 0; round < 10; round += 1) {
      const owner = await newUser()
      const member = await newMemberOf(owner)
      const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
      await complete(member, task)

      const [ownerLeft, memberLeft] = await Promise.all([
        leaveForGood(owner),
        as(member).post('/api/group/leave'),
      ])

      expect(memberLeft.status).toBe(200)
      expect([200, 400]).toContain(ownerLeft.status)
      const left = await rowsOf(owner.groupId, [task.id])
      const whole = expect.objectContaining({ households: 1, logs: 1 })
      expect(left).toEqual(ownerLeft.status === 200 ? NOTHING : whole)
      // Who may not leave yet is still the owner. After a leave, there is no role any more.
      expect((await me(owner)).role).toBe(ownerLeft.status === 200 ? null : 'owner')
    }
  })

  test('at the moment of anything else in another tab, it works, and no answer is an error of the server', async () => {
    const others = {
      leave: (owner) => leaveForGood(owner),
      log: (owner, task) => complete(owner, task),
      'a new chore': (owner) => as(owner).post('/api/tasks').send({ name: 'Late', basePoints: 1 }),
      'an edit': (owner, task) => as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 2 }),
      'a new category': (owner) => as(owner).post('/api/categories').send({ name: 'Late' }),
      'a category that goes': (owner, task, category) =>
        as(owner).delete(`/api/categories/${category.id}`),
      'a new color': (owner) => as(owner).patch('/api/group/my-color').send({ color: 'pink' }),
      'a new name': (owner) => as(owner).patch('/api/auth/me').send({ username: 'Işık' }),
      household: (owner) => as(owner).get('/api/group'),
      points: (owner) => as(owner).get('/api/group/points'),
      streaks: (owner) => as(owner).get('/api/group/streaks'),
      winners: (owner) => as(owner).get('/api/group/winners'),
      stats: (owner) => as(owner).get('/api/stats'),
      logs: (owner) => as(owner).get('/api/completions/page'),
    }
    for (const [name, other] of Object.entries(others)) {
      for (let round = 0; round < 6; round += 1) {
        const owner = await newUser()
        const { category } = (await as(owner).post('/api/categories').send({ name: 'Kitchen' }))
          .body
        const task = await createTask(owner, {
          name: 'Dishes',
          basePoints: 1,
          categoryId: category.id,
        })
        await complete(owner, task)

        const [left, ...answers] = await Promise.all([
          leaveForGood(owner),
          other(owner, task, category),
          other(owner, task, category),
          other(owner, task, category),
        ])

        // A second leave can come first: then this one finds nothing to leave.
        const leaves =
          name === 'leave' ? [left, ...answers].map((res) => res.status) : [left.status]
        expect({ name, leaves }).toEqual({ name, leaves: expect.arrayContaining([200]) })
        for (const { status, body } of answers) {
          expect({ name, status: status < 500, body }).toEqual({ name, status: true, body })
        }
        expect(await rowsOf(owner.groupId, [task.id])).toEqual(NOTHING)
      }
    }
  }, 60_000)

  test('an owner who leaves alone while someone joins never leaves a household without an owner', async () => {
    for (let round = 0; round < 10; round += 1) {
      const owner = await newUser()
      const joiner = await newAccount()

      const [leave, joined] = await Promise.all([
        leaveForGood(owner),
        join(joiner, owner.inviteCode),
      ])
      const members = await User.findAll({ where: { groupId: owner.groupId } })

      // Either the join came first (the owner can't leave), or the leave
      // came first (the household is gone). Never an error.
      expect([200, 400]).toContain(leave.status)
      expect([200, 404]).toContain(joined.status)
      const owners = members.filter((m) => m.role === 'owner')
      expect(owners).toHaveLength(members.length > 0 ? 1 : 0)
    }
  })
})

test('a deleted household never comes back, even with a new code at the same moment', async () => {
  for (let round = 0; round < 10; round += 1) {
    const owner = await newUser()

    const [leave, renew] = await Promise.all([
      leaveForGood(owner),
      as(owner).post('/api/group/invite-code'),
    ])
    const stranger = await newAccount()
    const code = renew.body.inviteCode ?? owner.inviteCode
    const joined = await join(stranger, code)

    // The leave always works. A renew that came after it gets 403.
    expect(leave.status).toBe(200)
    expect([200, 403]).toContain(renew.status)
    expect(joined.status).toBe(404)
  }
})

describe('removing someone', () => {
  const codeNow = async (user) => (await as(user).get('/api/group')).body.group.inviteCode

  test('an admin removes a member, who can come back only with the new code', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const res = await as(owner).delete(`/api/group/members/${member.id}`)
    const removed = await me(member)
    const withOld = await join(member, owner.inviteCode)
    const newCode = await codeNow(owner)
    const withNew = await join(member, newCode)

    expect(res.status).toBe(200)
    expect(removed.groupId).toBe(null)
    expect(newCode).not.toBe(owner.inviteCode)
    expect(withOld.status).toBe(404)
    expect(withNew.status).toBe(200)
  })

  test('shows the new code only to admins: not in the answer, and not to who was removed', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    const member = await newMemberOf(owner, 'stays')
    const removed = await newMemberOf(owner, 'removed')
    await setRole(owner, admin, 'admin')
    await setRole(owner, removed, 'admin')

    const res = await as(owner).delete(`/api/group/members/${removed.id}`)
    const newCode = await codeNow(admin)

    expect(res.body).toEqual({
      message: 'removed has been removed. The old invite code stopped working.',
    })
    expect(newCode).not.toBe(owner.inviteCode)
    expect(await codeNow(owner)).toBe(newCode)
    expect(await codeNow(member)).toBe(null)
    expect((await as(removed).get('/api/group')).status).toBe(403)
    const oldLink = await request(app).get(`/api/group/invite/${owner.inviteCode}`)
    expect(oldLink.status).toBe(404)
  })

  test('that is refused, and a leave, keep the code', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    const member = await newMemberOf(owner)
    await setRole(owner, admin, 'admin')

    await as(admin).delete(`/api/group/members/${owner.id}`)
    await as(member).post('/api/group/leave')

    expect(await codeNow(owner)).toBe(owner.inviteCode)
  })

  test('at the moment someone joins with the old code never fails', async () => {
    for (let round = 0; round < 5; round += 1) {
      const owner = await newUser()
      const member = await newMemberOf(owner)
      const joiner = await newAccount()

      const [remove, joined] = await Promise.all([
        as(owner).delete(`/api/group/members/${member.id}`),
        join(joiner, owner.inviteCode),
      ])

      expect(remove.status).toBe(200)
      expect([200, 404]).toContain(joined.status)
      expect((await join(member, owner.inviteCode)).status).toBe(404)
    }
  })

  test("an admin can't remove another admin, but the owner can", async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    const otherAdmin = await newMemberOf(owner, 'other')
    await setRole(owner, admin, 'admin')
    await setRole(owner, otherAdmin, 'admin')

    const byAdmin = await as(admin).delete(`/api/group/members/${otherAdmin.id}`)
    const byOwner = await as(owner).delete(`/api/group/members/${otherAdmin.id}`)

    expect(byAdmin.status).toBe(403)
    expect(byOwner.status).toBe(200)
  })

  test('nobody can remove the owner', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner)
    await setRole(owner, admin, 'admin')

    const res = await as(admin).delete(`/api/group/members/${owner.id}`)

    expect(res.status).toBe(403)
    expect((await me(owner)).groupId).toBe(owner.groupId)
  })

  test('refuses yourself, a stranger and a bad id', async () => {
    const owner = await newUser()
    const stranger = await newUser()

    const self = await as(owner).delete(`/api/group/members/${owner.id}`)
    const outsider = await as(owner).delete(`/api/group/members/${stranger.id}`)
    const badId = await as(owner).delete('/api/group/members/abc')

    expect(self.status).toBe(400)
    expect(outsider.status).toBe(404)
    expect(badId.status).toBe(400)
  })

  test("a member can't remove anyone", async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner, 'one')
    const other = await newMemberOf(owner, 'two')

    const res = await as(member).delete(`/api/group/members/${other.id}`)

    expect(res.status).toBe(403)
  })
})

describe('someone who stops being an admin while their edit waits', () => {
  // fields: what the other change saves in the row of the admin.
  function editDuring(admin, edit, fields) {
    const change = (transaction) => User.update(fields, { where: { id: admin.id }, transaction })
    return sendDuring(admin.groupId, change, edit)
  }

  test.each([
    ['a member', { role: 'member' }],
    ['someone who left', { role: null, groupId: null }],
  ])('changes no chore and no list any more, as %s', async (_name, change) => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    const gym = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [
        { label: 'Push', points: 5 },
        { label: 'Pull', points: 5 },
      ],
    })
    const old = await createTask(owner, { name: 'Old', basePoints: 1 })
    await as(owner).patch(`/api/tasks/${old.id}/archive`)
    const path = `/api/tasks/${gym.id}`
    const push = `${path}/options/${gym.options[0].id}`
    const edits = [
      () => as(admin).patch(path).send({ name: 'Nope' }),
      () => as(admin).patch(`${path}/archive`),
      () => as(admin).patch(`/api/tasks/${old.id}/reactivate`),
      () => as(admin).post(`${path}/options`).send({ label: 'Nope', points: 100 }),
      () => as(admin).patch(push).send({ points: 100 }),
      () => as(admin).delete(push),
    ]
    const before = (await as(owner).get('/api/tasks')).body

    for (const edit of edits) {
      await User.update({ role: 'admin', groupId: owner.groupId }, { where: { id: admin.id } })
      expect((await editDuring(admin, edit, change)).status).toBe(403)
    }
    expect((await as(owner).get('/api/tasks')).body).toEqual(before)
  })

  test('deletes no chore for good after the household has another owner', async () => {
    const owner = await newUser()
    const old = await createTask(owner, { name: 'Old', basePoints: 1 })
    await as(owner).patch(`/api/tasks/${old.id}/archive`)
    const edit = () => as(owner).delete(`/api/tasks/${old.id}`).send({ confirmName: 'Old' })

    expect((await editDuring(owner, edit, { role: 'admin' })).status).toBe(403)
  })
})

describe('roles', () => {
  test('the owner makes a member an admin, and back; it works at once', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const promote = await setRole(owner, member, 'admin')
    const asAdmin = await as(member).post('/api/tasks').send({ name: 'Vacuum', basePoints: 1 })
    const demote = await setRole(owner, member, 'member')
    const asMember = await as(member).post('/api/tasks').send({ name: 'Mop', basePoints: 1 })

    expect(promote.body.member.role).toBe('admin')
    expect(asAdmin.status).toBe(201)
    expect(demote.body.member.role).toBe('member')
    expect(asMember.status).toBe(403)
  })

  test("an admin can't change roles, so two admins can't demote each other", async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner, 'admin')
    const otherAdmin = await newMemberOf(owner, 'other')
    await setRole(owner, admin, 'admin')
    await setRole(owner, otherAdmin, 'admin')

    const res = await setRole(admin, otherAdmin, 'member')

    expect(res.status).toBe(403)
  })

  test('refuses an unknown role, your own role and a stranger', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const stranger = await newUser()

    const unknown = await setRole(owner, member, 'owner')
    const own = await setRole(owner, owner, 'member')
    const outsider = await setRole(owner, stranger, 'admin')

    expect(unknown.status).toBe(400)
    expect(own.status).toBe(400)
    expect(outsider.status).toBe(404)
  })

  test('the owner can hand the household over, then leave', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const res = await as(owner).post(`/api/group/members/${member.id}/make-owner`)
    const leave = await leaveForGood(owner)

    expect(res.status).toBe(200)
    expect((await me(member)).role).toBe('owner')
    expect(leave.status).toBe(200)
  })

  test('only the owner can hand it over', async () => {
    const owner = await newUser()
    const admin = await newMemberOf(owner)
    await setRole(owner, admin, 'admin')

    const res = await as(admin).post(`/api/group/members/${admin.id}/make-owner`)

    expect(res.status).toBe(403)
  })
})

describe('points per member', () => {
  const DAY = 24 * 60 * 60 * 1000

  function daysAgo(days) {
    return new Date(Date.now() - days * DAY).toISOString()
  }

  test("adds up each member's points, highest first, with their role and color, for this week, month or all time", async () => {
    const owner = await newUser('owner')
    const member = await newMemberOf(owner, 'kid')
    // 2 points x low priority (1) = 2 points per log.
    const task = await createTask(owner, {
      name: 'Dishes',
      basePoints: 2,
      priority: 'low',
    })

    await complete(member, task, { quantity: 3 }) // now: 6 points
    await complete(owner, task, {}) // now: 2 points
    await complete(owner, task, { completedAt: daysAgo(8) }) // before this week: 2 points
    await completeLongAgo(owner, task, { completedAt: daysAgo(40) }) // before this month: 2 points

    const week = await as(owner).get('/api/group/points?period=week')
    const all = await as(owner).get('/api/group/points?period=all')
    const month = await as(owner).get('/api/group/points?period=month')

    expect(week.status).toBe(200)
    expect(week.body.timeZone).toBe('Europe/Oslo')
    expect(week.body.members).toEqual([
      { id: member.id, username: 'kid', role: 'member', color: 'green', points: 6, daysOff: 0 },
      { id: owner.id, username: 'owner', role: 'owner', color: 'blue', points: 2, daysOff: 0 },
    ])
    expect(all.body.members).toEqual([
      { id: member.id, username: 'kid', role: 'member', color: 'green', points: 6, daysOff: 0 },
      { id: owner.id, username: 'owner', role: 'owner', color: 'blue', points: 6, daysOff: 0 },
    ])
    // 8 days ago can be in this month or the last one, 40 days ago never is.
    const ownerMonth = month.body.members.find((m) => m.id === owner.id).points
    expect([2, 4]).toContain(ownerMonth)
  })

  test('the week is the default, and an unknown period is refused', async () => {
    const owner = await newUser()

    const plain = await as(owner).get('/api/group/points')
    const wrong = await as(owner).get('/api/group/points?period=decade')

    expect(plain.body.period).toBe('week')
    expect(wrong.status).toBe(400)
    expect(wrong.body.error).toBe(
      'period must be day, week, lastWeek, month, lastMonth, year, all or range.',
    )
  })

  test("this year starts on 1 January in the household's time zone", async () => {
    // 10 March 2027. The household is in Oslo (UTC+1 in winter).
    fakeClock('2027-03-10T12:00:00Z')
    try {
      const owner = await newUser('owner')
      // 2 points x low priority (1) = 2 points per log.
      const task = await createTask(owner, { name: 'Dishes', basePoints: 2, priority: 'low' })
      await completeLongAgo(owner, task, { completedAt: '2026-12-31T23:30:00Z' }) // 00:30 on 1 Jan: in
      await completeLongAgo(owner, task, { completedAt: '2027-02-01T12:00:00Z' }) // February: in
      await completeLongAgo(owner, task, { completedAt: '2026-12-31T22:59:00Z' }) // 23:59 on 31 Dec: out

      const res = await as(owner).get('/api/group/points?period=year')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        period: 'year',
        since: '2026-12-31T23:00:00.000Z',
        until: null,
      })
      expect(res.body.members[0].points).toBe(4)
    } finally {
      jest.useRealTimers()
    }
  })

  test("today starts at midnight in the household's time zone", async () => {
    // 00:05 on Saturday 16 January 2027 in Oslo (UTC+1). In UTC it is 23:05 on the 15th.
    fakeClock('2027-01-15T23:05:00Z')
    try {
      const owner = await newUser('owner')
      const member = await newMemberOf(owner, 'kid')
      // 2 points x low priority (1) = 2 points per log.
      const task = await createTask(owner, { name: 'Dishes', basePoints: 2, priority: 'low' })
      await complete(owner, task, { completedAt: '2027-01-15T23:00:00Z', quantity: 2 }) // 00:00: 4 points
      await complete(member, task, { completedAt: '2027-01-15T23:04:00Z' }) // 00:04: 2 points
      await complete(member, task, { completedAt: '2027-01-15T22:59:00Z' }) // 23:59 Friday: not today

      const res = await as(owner).get('/api/group/points?period=day')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        period: 'day',
        since: '2027-01-15T23:00:00.000Z',
        until: null,
      })
      expect(res.body.members.map(({ username, points }) => ({ username, points }))).toEqual([
        { username: 'owner', points: 4 },
        { username: 'kid', points: 2 },
      ])
    } finally {
      jest.useRealTimers()
    }
  })

  test("a range of days counts whole days in the household's time zone, both ends included", async () => {
    const owner = await newUser('owner')
    const task = await createTask(owner, {
      name: 'Dishes',
      basePoints: 2,
      priority: 'low',
    })
    // The household is in Oslo (UTC+1 in November).
    await completeLongAgo(owner, task, { completedAt: '2026-11-02T23:30:00+01:00' }) // 2 Nov: out
    await completeLongAgo(owner, task, { completedAt: '2026-11-03T00:30:00+01:00' }) // 3 Nov: in
    await completeLongAgo(owner, task, { completedAt: '2026-11-04T23:59:00+01:00' }) // 4 Nov: in
    await completeLongAgo(owner, task, { completedAt: '2026-11-05T00:00:00+01:00' }) // 5 Nov: out

    const res = await as(owner).get('/api/group/points?period=range&from=2026-11-03&to=2026-11-04')

    expect(res.status).toBe(200)
    expect(res.body.members).toEqual([
      { id: owner.id, username: 'owner', role: 'owner', color: 'blue', points: 4, daysOff: 0 },
    ])
    expect(res.body.since).toBe('2026-11-02T23:00:00.000Z')
    expect(res.body.until).toBe('2026-11-04T23:00:00.000Z')
  })

  test('a range needs 2 real dates, the first not after the last', async () => {
    const owner = await newUser()
    const ranges = [
      'from=2026-11-03',
      'from=2026-11-05&to=2026-11-03',
      'from=2026-02-30&to=2026-03-01',
      'from=2026-13-01&to=2026-13-05',
      'from=2026-11-31&to=2026-11-32',
      'from=3.11.2026&to=4.11.2026',
      'from=1999-12-31&to=2000-01-01',
      'from=2026-11-03&to=9999-12-31',
      'from=2026-11-03&from=2026-11-04&to=2026-11-05',
    ]

    for (const range of ranges) {
      const res = await as(owner).get(`/api/group/points?period=range&${range}`)
      expect(res.status).toBe(400)
    }
    const oneDay = await as(owner).get(
      '/api/group/points?period=range&from=2026-11-03&to=2026-11-03',
    )
    expect(oneDay.status).toBe(200)
  })

  test('someone who left is not on the list', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    await as(member).post('/api/group/leave')

    const res = await as(owner).get('/api/group/points?period=all')

    expect(res.body.members.map((m) => m.id)).toEqual([owner.id])
  })
})
