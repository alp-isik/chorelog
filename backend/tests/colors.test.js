const { newAccount, newUser, newMemberOf, as } = require('./helpers')
const { User } = require('../models')
const { giveMissingColors } = require('../services/colors')

// In the order in which people get them.
const COLORS = ['blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'teal', 'brown']

function pick(user, color) {
  return as(user).patch('/api/group/my-color').send({ color })
}

function join(user, owner) {
  return as(user).post('/api/group/join').send({ inviteCode: owner.inviteCode })
}

// The colors of the people in the household, in the order of the accounts.
async function colorsOf(user) {
  const res = await as(user).get('/api/group')
  return res.body.group.members.map((member) => member.color)
}

async function myColor(user) {
  return (await as(user).get('/api/auth/me')).body.user.color
}

// An owner with more people, up to this many in the household.
async function householdOf(count) {
  const people = [await newUser('owner')]
  while (people.length < count) {
    people.push(await newMemberOf(people[0], `person${people.length + 1}`))
  }
  return people
}

describe('the color a person gets', () => {
  test('is the first free one, for the owner and for each person who joins', async () => {
    const people = await householdOf(8)

    expect(await colorsOf(people[0])).toEqual(COLORS)
    expect(await myColor(people[7])).toBe('brown')
  })

  test('is none without a household', async () => {
    const user = await newAccount()

    expect(await myColor(user)).toBe(null)
  })

  test('with more than 8 people, the colors come round again: the least used one', async () => {
    const [owner, , yellowSoon] = await householdOf(10)
    expect(await colorsOf(owner)).toEqual([...COLORS, 'blue', 'green'])

    // Yellow is free again, so the next person gets it, not a second one of another color.
    await as(yellowSoon).post('/api/group/leave')
    const next = await newMemberOf(owner, 'next')

    expect(await myColor(next)).toBe('yellow')
  })

  test('is free again after a leave, a removal and a deleted account', async () => {
    const [owner, leaver, removed, deleted] = await householdOf(4)
    await as(leaver).post('/api/group/leave')
    await as(owner).delete(`/api/group/members/${removed.id}`)
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })

    // The code changed with the removal.
    owner.inviteCode = (await as(owner).get('/api/group')).body.group.inviteCode
    await newMemberOf(owner, 'one')
    await newMemberOf(owner, 'two')
    await newMemberOf(owner, 'three')

    expect(await colorsOf(owner)).toEqual(['blue', 'green', 'yellow', 'orange'])
  })

  test('stays the same in the next household when it is free there', async () => {
    const [, mover] = await householdOf(2)
    const [otherOwner] = await householdOf(1)
    await pick(mover, 'teal')
    await as(mover).post('/api/group/leave')

    await join(mover, otherOwner)

    expect(await colorsOf(otherOwner)).toEqual(['teal', 'blue'])
  })

  test('is the first free one in the next household when theirs is taken there', async () => {
    const [, mover] = await householdOf(2)
    const [otherOwner, otherMember] = await householdOf(2)
    await pick(mover, 'teal')
    await pick(otherMember, 'teal')
    await as(mover).post('/api/group/leave')

    await join(mover, otherOwner)

    expect(await colorsOf(otherOwner)).toEqual(['green', 'blue', 'teal'])
  })

  test('stays the same in a household of your own', async () => {
    const [, mover] = await householdOf(2)
    await as(mover).post('/api/group/leave')

    await as(mover).post('/api/group').send({ name: 'Alone' })

    expect(await myColor(mover)).toBe('green')
  })

  test('two people who join at the same moment get two colors', async () => {
    for (let round = 0; round < 5; round += 1) {
      const owner = await newUser()
      const joiners = [await newAccount(), await newAccount(), await newAccount()]

      const joins = await Promise.all(joiners.map((joiner) => join(joiner, owner)))

      expect(joins.map((res) => res.status)).toEqual([200, 200, 200])
      expect((await colorsOf(owner)).sort()).toEqual(['blue', 'green', 'orange', 'yellow'])
    }
  })
})

describe('picking a color', () => {
  test('saves it for everyone, and the colors of the others stay', async () => {
    const [owner, member, other] = await householdOf(3)

    const res = await pick(member, 'purple')

    expect(res.status).toBe(200)
    expect(res.body.member).toMatchObject({ id: member.id, color: 'purple' })
    expect(await myColor(member)).toBe('purple')
    expect(await colorsOf(other)).toEqual(['blue', 'purple', 'yellow'])
    const points = await as(owner).get('/api/group/points?period=all')
    const inPoints = points.body.members.find((person) => person.id === member.id)
    expect(inPoints.color).toBe('purple')
  })

  test('a color that someone else has is refused, with their name', async () => {
    const [owner, member] = await householdOf(2)
    await as(member).patch('/api/auth/me').send({ username: 'Nora' })

    const res = await pick(owner, 'green')

    expect(res.status).toBe(409)
    expect(res.body.error).toBe('Nora has that color.')
    expect(await colorsOf(owner)).toEqual(['blue', 'green'])
  })

  test('your own color again changes nothing, also when you share it', async () => {
    const people = await householdOf(9)

    const res = await pick(people[8], 'blue')

    expect(res.status).toBe(200)
    expect(await colorsOf(people[0])).toEqual([...COLORS, 'blue'])
  })

  test('the color you had is free for someone else', async () => {
    const [owner, member] = await householdOf(2)
    await pick(owner, 'pink')

    const res = await pick(member, 'blue')

    expect(res.status).toBe(200)
    expect(await colorsOf(owner)).toEqual(['pink', 'blue'])
  })

  test('the colors of another household do not count', async () => {
    const [owner] = await householdOf(1)
    const [otherOwner] = await householdOf(1)
    await pick(otherOwner, 'pink')

    expect((await pick(owner, 'pink')).status).toBe(200)
  })

  test('only the 8 colors count', async () => {
    const owner = await newUser()

    for (const color of ['red', 'Green', '', null, undefined, 1, ['green'], { green: true }]) {
      const res = await pick(owner, color)
      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/^The color must be one of these: blue, green, /)
    }
    expect(await myColor(owner)).toBe('blue')
  })

  test('needs a household', async () => {
    const user = await newAccount()

    const res = await pick(user, 'green')

    expect(res.status).toBe(403)
    expect(await myColor(user)).toBe(null)
  })

  test('two people who pick one color at the same moment: only one gets it', async () => {
    for (let round = 0; round < 10; round += 1) {
      const people = await householdOf(3)

      const results = await Promise.all(people.map((person) => pick(person, 'teal')))

      expect(results.map((res) => res.status).sort()).toEqual([200, 409, 409])
      const colors = await colorsOf(people[0])
      expect(colors.filter((color) => color === 'teal')).toHaveLength(1)
      expect(new Set(colors).size).toBe(3)
    }
  })

  test('a pick and a join at the same moment never end in one color for two', async () => {
    for (let round = 0; round < 10; round += 1) {
      const owner = await newUser()
      const joiner = await newAccount()

      // Green is also the color that the new person would get.
      const [picked, joined] = await Promise.all([pick(owner, 'green'), join(joiner, owner)])

      expect([200, 409]).toContain(picked.status)
      expect(joined.status).toBe(200)
      expect(new Set(await colorsOf(owner)).size).toBe(2)
    }
  })
})

describe('accounts from before people had colors', () => {
  test('get one at the start of the server, in the order of the accounts', async () => {
    const people = await householdOf(5)
    const outside = await newAccount()
    await User.update({ color: null }, { where: { groupId: people[0].groupId } })

    await giveMissingColors()

    expect(await colorsOf(people[0])).toEqual(['blue', 'green', 'yellow', 'orange', 'pink'])
    expect(await myColor(outside)).toBe(null)
  })

  test('a second start changes nothing, and a color that someone has is not given out', async () => {
    const people = await householdOf(3)
    await pick(people[0], 'brown')
    await pick(people[1], 'blue')
    await User.update({ color: null }, { where: { id: people[2].id } })

    await giveMissingColors()
    await pick(people[0], 'teal')
    await giveMissingColors()

    expect(await colorsOf(people[0])).toEqual(['teal', 'blue', 'green'])
  })
})
