const { DateTime } = require('luxon')
const {
  newUser,
  newMemberOf,
  as,
  createChore,
  IN_NO_ROOM,
  logChore,
  logLongAgo,
} = require('./helpers')
const { Chore, Floor, Household, Log, LogRoom, Room, sequelize } = require('../models')

const HOME = [
  { name: 'Kitchen', kind: 'kitchen' },
  { name: 'Bedroom', kind: 'bedroom' },
  { name: 'Bathroom', kind: 'bathroom' },
  { name: 'Sauna', kind: null },
  { name: 'Balcony', kind: 'balcony' },
]
const TWO_FLOORS = [
  {
    name: 'Downstairs',
    rooms: [
      { name: 'Kitchen', kind: 'kitchen' },
      { name: 'Bathroom', kind: 'bathroom' },
    ],
  },
  {
    name: 'Upstairs',
    rooms: [
      { name: 'Bedroom', kind: 'bedroom' },
      { name: 'Bathroom', kind: 'bathroom' },
    ],
  },
]
const VACUUM = { name: 'Vacuum', basePoints: 4, roomScope: 'home', roomPoints: 1 }
const TOILET = {
  name: 'Clean the toilet',
  basePoints: 2,
  priority: 'medium',
  roomScope: 'kind',
  roomKind: 'bathroom',
}

const save = (user, body) => as(user).put('/api/rooms').send(body)
const read = async (user) => (await as(user).get('/api/rooms')).body
const names = (home) => home.rooms.map(({ name }) => name)

// A new owner of a home with these rooms: { owner, floors, rooms }.
async function newHome(body = { rooms: HOME }) {
  const owner = await newUser()
  const home = (await save(owner, body)).body
  return { owner, ...home }
}

async function choreOf(user, name) {
  const { chores } = (await as(user).get('/api/chores')).body
  return chores.find((chore) => chore.name === name)
}

async function pointsOf(user) {
  const { members } = (await as(user).get('/api/household/points?period=all')).body
  return members.find(({ id }) => id === user.id).points
}

describe('the rooms of a home', () => {
  test('a new household has none', async () => {
    const owner = await newUser()

    expect(await read(owner)).toEqual({ floors: [], rooms: [] })
  })

  test('one floor: the rooms come back in order, and only what is outside is not in the whole home', async () => {
    const { owner, rooms } = await newHome()

    expect(rooms[0]).toEqual({
      id: expect.any(Number),
      name: 'Kitchen',
      kind: 'kitchen',
      picture: null,
      floorId: null,
      inWholeHome: true,
    })
    expect(rooms.map(({ name, inWholeHome }) => [name, inWholeHome])).toEqual([
      ['Kitchen', true],
      ['Bedroom', true],
      ['Bathroom', true],
      ['Sauna', true],
      ['Balcony', false],
    ])
    expect(await read(owner)).toEqual({ floors: [], rooms })
  })

  test.each([
    ...['Garden', 'Front porch', 'Garage 2', "Nora's shed", ' BACKYARD ', 'Barn', 'Greenhouse 2'],
    ...['Storage', 'Bike storage', 'Storage room', 'Wine cellar'],
  ])('nobody lives in "%s", so it is not in the whole home', async (name) => {
    const kitchen = { name: 'Kitchen', kind: 'kitchen' }
    const { rooms } = await newHome({ rooms: [kitchen, { name }] })

    expect(rooms[1]).toMatchObject({ kind: null, inWholeHome: false })
  })

  test.each(['Garden room', 'Gardenia', 'Deckhouse', 'Loft', 'Attic', 'Guest room'])(
    '"%s" is a room like every other',
    async (name) => {
      expect((await newHome({ rooms: [{ name }] })).rooms[0].inWholeHome).toBe(true)
    },
  )

  test('two floors: each room says its floor, and two floors can both have a bathroom', async () => {
    const { floors, rooms } = await newHome({ floors: TWO_FLOORS })

    expect(floors.map(({ name }) => name)).toEqual(['Downstairs', 'Upstairs'])
    const [down, up] = floors.map(({ id }) => id)
    expect(rooms.map(({ name, floorId }) => [name, floorId])).toEqual([
      ['Kitchen', down],
      ['Bathroom', down],
      ['Bedroom', up],
      ['Bathroom', up],
    ])
  })

  test('one floor sent as a list of floors is a home without floors', async () => {
    const { floors, rooms } = await newHome({ floors: [TWO_FLOORS[0]] })

    expect(floors).toEqual([])
    expect(rooms.map(({ floorId }) => floorId)).toEqual([null, null])
  })

  test('the same save sent twice changes nothing', async () => {
    const { owner, ...home } = await newHome({ floors: TWO_FLOORS })

    const again = await save(owner, { floors: TWO_FLOORS })

    expect(again.status).toBe(200)
    expect(again.body).toEqual(home)
    expect(await Room.count({ where: { householdId: owner.householdId } })).toBe(4)
  })

  test('a save renames, moves, adds and takes away', async () => {
    const { owner, floors, rooms } = await newHome({ floors: TWO_FLOORS })
    const [kitchen, , bedroom] = rooms

    const res = await save(owner, {
      floors: [
        { id: floors[1].id, name: 'Top floor', rooms: [{ ...kitchen, name: 'Small kitchen' }] },
        { name: 'Basement', rooms: [bedroom, { name: 'Office', kind: 'office' }] },
      ],
    })

    expect(res.body.floors[0]).toEqual({ id: floors[1].id, name: 'Top floor' })
    expect(res.body.rooms).toMatchObject([
      { id: kitchen.id, name: 'Small kitchen', floorId: floors[1].id },
      { id: bedroom.id, floorId: res.body.floors[1].id },
      { name: 'Office' },
    ])
    expect(await Floor.count({ where: { householdId: owner.householdId } })).toBe(2)
    expect(await Room.count({ where: { householdId: owner.householdId } })).toBe(3)
  })

  test.each([
    [
      'another room',
      ({ rooms }) => ({ rooms: [...rooms, { name: 'Office', kind: 'office' }] }),
      ({ rooms }) => rooms.at(-1).name === 'Office',
    ],
    [
      'another name of a room',
      ({ rooms: [kitchen, ...rest] }) => ({
        rooms: [{ ...kitchen, name: 'Big kitchen' }, ...rest],
      }),
      ({ rooms }) => rooms[0].name === 'Big kitchen',
    ],
    [
      'another picture of a room',
      ({ rooms: [kitchen, ...rest] }) => ({ rooms: [{ ...kitchen, picture: 'cooking' }, ...rest] }),
      ({ rooms }) => rooms[0].picture === 'cooking',
    ],
    [
      'a room less',
      ({ rooms }) => ({ rooms: rooms.slice(1) }),
      ({ rooms }) => rooms[0].name === 'Bedroom',
    ],
    ['floors', () => ({ floors: TWO_FLOORS }), ({ floors }) => floors.length === 2],
  ])('a save on top of %s from another admin is refused', async (_, change, isThere) => {
    const { owner, ...before } = await newHome()
    const other = await newMemberOf(owner)
    await as(owner).patch(`/api/household/members/${other.id}/role`).send({ role: 'admin' })
    // With a log, a room that is taken out stays in the table.
    const vacuum = await createChore(owner, VACUUM)
    await logChore(owner, vacuum)
    const theirs = (await save(other, { ...change(before), before })).body
    expect(isThere(theirs)).toBe(true)

    const res = await save(owner, { rooms: [...before.rooms, { name: 'Attic' }], before })

    expect(res.status).toBe(409)
    expect(res.body.error).toBe('Someone just changed the rooms. Check them and save again.')
    expect(await read(owner)).toEqual(theirs)
  })

  test('a save on top of another name of a floor is refused', async () => {
    const { owner, ...before } = await newHome({ floors: TWO_FLOORS })
    const [down, up] = before.floors.map((floor) => ({
      ...floor,
      rooms: before.rooms.filter(({ floorId }) => floorId === floor.id),
    }))
    await save(owner, { floors: [{ ...down, name: 'Ground floor' }, up], before })

    const res = await save(owner, { floors: [down, { ...up, name: 'Top floor' }], before })

    expect(res.status).toBe(409)
    expect((await read(owner)).floors.map(({ name }) => name)).toEqual(['Ground floor', 'Upstairs'])
  })

  test('a second try after a lost answer works, also with one more change', async () => {
    const { owner, ...before } = await newHome()
    const [kitchen, bedroom, ...rest] = before.rooms
    const rooms = [{ ...kitchen, name: 'Big kitchen' }, ...rest, { name: 'Office', kind: 'office' }]
    const first = await save(owner, { rooms, before })

    const again = await save(owner, { rooms, before })
    expect(again.status).toBe(200)
    expect(again.body).toEqual(first.body)

    const more = await save(owner, { rooms: [...rooms, { name: 'Attic' }], before })
    expect(more.status).toBe(200)
    expect(names(more.body)).toEqual([...names(first.body), 'Attic'])
    expect(names(more.body)).not.toContain(bedroom.name)
  })

  test('has the picture that an admin picked, or null for the one by its name', async () => {
    const { owner, rooms } = await newHome({
      rooms: [{ name: "Nora's office", picture: 'tech' }, { name: 'Porch' }],
    })
    const [office, porch] = rooms
    expect(rooms.map(({ picture }) => picture)).toEqual(['tech', null])

    const later = await save(owner, {
      rooms: [
        { ...office, picture: null },
        { ...porch, picture: 'outdoors' },
      ],
    })
    expect(later.body.rooms.map(({ picture }) => picture)).toEqual([null, 'outdoors'])
    expect(await read(owner)).toEqual(later.body)
    const stats = await as(owner).get(`/api/rooms/${porch.id}/stats`)
    expect(stats.body.room).toMatchObject({ name: 'Porch', picture: 'outdoors' })
  })

  test('keeps its picture in a save that does not send it, also with another name', async () => {
    const { owner, ...before } = await newHome({ rooms: [{ name: 'Porch', picture: 'outdoors' }] })
    const [{ id }] = before.rooms

    const res = await save(owner, { rooms: [{ id, name: 'Front porch' }], before })

    expect(res.body.rooms).toMatchObject([{ id, name: 'Front porch', picture: 'outdoors' }])
  })

  test('a save without the picture works on top of a new one from another admin', async () => {
    const { owner, ...before } = await newHome({ rooms: [{ name: 'Porch' }] })
    const [{ id, name }] = before.rooms
    await save(owner, { rooms: [{ id, name, picture: 'outdoors' }], before })

    const res = await save(owner, { rooms: [{ id, name }, { name: 'Attic' }], before })

    expect(res.status).toBe(200)
    expect(res.body.rooms.map(({ picture }) => picture)).toEqual(['outdoors', null])
  })

  test.each([true, false])(
    'comes back by its name with its picture, logged: %s',
    async (isLogged) => {
      const { owner, rooms } = await newHome({ rooms: [{ name: 'Porch', picture: 'outdoors' }] })
      if (isLogged) {
        await logChore(owner, await createChore(owner, VACUUM), { roomIds: [rooms[0].id] })
      }
      await save(owner, { rooms: [{ name: 'Attic' }] })

      const res = await save(owner, { rooms: [{ name: 'Attic' }, { name: 'porch' }] })

      expect(res.body.rooms[1]).toMatchObject({ name: 'porch', picture: 'outdoors' })
    },
  )

  test('from two floors to one, and to no rooms at all', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })

    const one = await save(owner, { rooms: rooms.slice(0, 3) })
    expect(one.body.floors).toEqual([])
    expect(one.body.rooms.map(({ id, floorId }) => [id, floorId])).toEqual(
      rooms.slice(0, 3).map(({ id }) => [id, null]),
    )

    const none = await save(owner, { rooms: [] })
    expect(none.body).toEqual({ floors: [], rooms: [] })
  })

  // A floor as the app sends it when nothing on it changes.
  const withRooms = (floor, rooms) => ({
    ...floor,
    rooms: rooms.filter(({ floorId }) => floorId === floor.id),
  })

  test('a floor that is taken out comes back by its name, with its room, its log and its chore', async () => {
    const { owner, floors, rooms } = await newHome({
      floors: [...TWO_FLOORS, { name: 'Attic', rooms: [{ name: 'Loft', picture: 'outdoors' }] }],
    })
    const [down, up, attic] = floors
    const loft = rooms.at(-1)
    const chore = await createChore(owner, { ...VACUUM, roomScope: 'room', roomId: loft.id })
    await logChore(owner, chore)

    const without = await save(owner, { floors: [withRooms(down, rooms), withRooms(up, rooms)] })
    expect(without.body.floors).toEqual([down, up])
    expect((await as(owner).get('/api/rooms/stats')).body.floors).toEqual([down, up])
    const page = (await as(owner).get(`/api/rooms/${loft.id}/stats`)).body
    expect(page.room).toMatchObject({ isActive: false, floorName: null })
    const logs = (await as(owner).get('/api/logs/page')).body.logs
    expect(logs[0].rooms).toEqual([{ id: loft.id, name: 'Loft', floorName: null }])

    const back = await save(owner, {
      floors: [
        withRooms(down, rooms),
        withRooms(up, rooms),
        { name: 'attic', rooms: [{ name: 'Loft' }] },
      ],
    })

    expect(back.body.floors).toEqual([down, up, { id: attic.id, name: 'attic' }])
    expect(back.body.rooms.at(-1)).toEqual(loft)
    const stats = (await as(owner).get('/api/rooms/stats')).body.rooms
    expect(stats.at(-1)).toMatchObject({ id: loft.id, last: { choreName: 'Vacuum' } })
    expect((await choreOf(owner, 'Vacuum')).roomId).toBe(loft.id)
  })

  test('from two floors to one, a room that is taken out comes back with its floor', async () => {
    const { owner, floors, rooms } = await newHome({ floors: TWO_FLOORS })
    const [kitchen, , bedroom] = rooms
    await logChore(owner, await createChore(owner, VACUUM), { roomIds: [bedroom.id] })
    await save(owner, { rooms: [kitchen] })

    const back = await save(owner, {
      floors: [
        { name: 'Downstairs', rooms: [kitchen] },
        { name: 'Upstairs', rooms: [{ name: 'Bedroom', kind: 'bedroom' }] },
      ],
    })

    expect(back.body.floors[1]).toEqual(floors[1])
    expect(back.body.rooms[1]).toEqual(bedroom)
  })

  test('from two floors to one, a room that is taken out comes back on the one floor too', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })
    const [kitchen, , bedroom] = rooms
    await logChore(owner, await createChore(owner, VACUUM), { roomIds: [bedroom.id] })
    await save(owner, { rooms: [kitchen] })

    const back = await save(owner, { rooms: [kitchen, { name: 'Bedroom', kind: 'bedroom' }] })

    expect(back.body.floors).toEqual([])
    expect(back.body.rooms[1]).toEqual({ ...bedroom, floorId: null })
  })

  test('a floor stays in the database only while a room on it does', async () => {
    const { owner, floors, rooms } = await newHome({ floors: TWO_FLOORS })
    const [kitchen, , bedroom] = rooms
    const floorsLeft = async () =>
      (await Floor.findAll({ where: { householdId: owner.householdId } })).map(
        ({ name, isActive }) => [name, isActive],
      )
    await logChore(owner, await createChore(owner, VACUUM), { roomIds: [bedroom.id] })
    await save(owner, { rooms: [kitchen] })
    expect(await floorsLeft()).toEqual([['Upstairs', false]])

    await save(owner, { rooms: [kitchen, { ...bedroom, name: 'Office' }] })
    expect(await floorsLeft()).toEqual([])
    expect(floors).toHaveLength(2)
  })

  test('a save on top of a floor that another admin took out is refused', async () => {
    const { owner, ...before } = await newHome({ floors: TWO_FLOORS })
    await logChore(owner, await createChore(owner, VACUUM))
    const [down, up] = before.floors.map((floor) => withRooms(floor, before.rooms))
    await save(owner, { floors: [down, { name: 'Attic', rooms: [] }], before })

    const res = await save(owner, { floors: [down, { ...up, name: 'Top floor' }], before })

    expect(res.status).toBe(409)
    expect((await read(owner)).floors.map(({ name }) => name)).toEqual(['Downstairs', 'Attic'])
  })

  test('a new room can take the name that another one gives up in the same save', async () => {
    const { owner, rooms } = await newHome()
    const bathroom = rooms[2]

    const res = await save(owner, {
      rooms: [
        { name: 'Bathroom', kind: 'bathroom' },
        { ...bathroom, name: 'Guest toilet' },
      ],
    })

    expect(names(res.body)).toEqual(['Bathroom', 'Guest toilet'])
    expect(res.body.rooms[1].id).toBe(bathroom.id)
  })

  test.each([
    ['nothing', {}, 'Send floors or rooms.'],
    ['both', { floors: [], rooms: [] }, 'Send floors or rooms.'],
    ['text', { rooms: 'Kitchen' }, 'rooms must be a list.'],
    ['a list of text', { rooms: ['Kitchen'] }, 'rooms must be a list.'],
    [
      'a floor with no rooms list',
      { floors: [{ name: 'A' }, { name: 'B' }] },
      'rooms must be a list.',
    ],
    ['no list of floors', { floors: null }, 'floors must be a list.'],
    ['no list of rooms', { rooms: null }, 'rooms must be a list.'],
    ['one floor with no rooms list', { floors: [{ name: 'A' }] }, 'rooms must be a list.'],
    ['a set from before that is no home', { rooms: [], before: 'x' }, 'before must be the rooms'],
    [
      'a set from before with no list',
      { rooms: [], before: { floors: [], rooms: [null] } },
      'before.rooms must be a list.',
    ],
    ['no name', { rooms: [{ kind: 'kitchen' }] }, 'Room name is required.'],
    ['a blank name', { rooms: [{ name: ' ' }] }, "Room name can't be blank."],
    ['a list as a name', { rooms: [{ name: ['Kitchen'] }] }, 'Room name must be text.'],
    [
      'a long name',
      { rooms: [{ name: 'a'.repeat(51) }] },
      'Room name can be at most 50 characters.',
    ],
    ['a wrong kind', { rooms: [{ name: 'A', kind: 'toString' }] }, 'The kind of room must be'],
    [
      'an unknown picture',
      { rooms: [{ name: 'A', picture: 'dragon' }] },
      'Pick a picture from the library, or none.',
    ],
    [
      'a list as a picture',
      { rooms: [{ name: 'A', picture: ['dog'] }] },
      'Pick a picture from the library, or none.',
    ],
    [
      'the same name twice',
      { rooms: [{ name: 'Bathroom' }, { name: ' bathroom ' }] },
      '"bathroom" is there twice. Give one another name.',
    ],
    [
      'the same floor twice',
      {
        floors: [
          { name: 'Up', rooms: [] },
          { name: 'Up', rooms: [] },
        ],
      },
      '"Up" is there twice. Give one another name.',
    ],
    [
      'a floor with no name',
      { floors: [{ rooms: [] }, { name: 'Up', rooms: [] }] },
      'Floor name is required.',
    ],
    [
      '6 floors',
      { floors: [1, 2, 3, 4, 5, 6].map((name) => ({ name: `Floor ${name}`, rooms: [] })) },
      'A home can have at most 5 floors.',
    ],
    [
      '41 rooms',
      { rooms: Array.from({ length: 41 }, (_, i) => ({ name: `Room ${i}` })) },
      'A home can have at most 40 rooms.',
    ],
    // The number comes first: to compare the names of thousands of rooms stops the API for seconds.
    [
      '41 rooms with the same name',
      { rooms: Array.from({ length: 41 }, () => ({ name: 'Bathroom' })) },
      'A home can have at most 40 rooms.',
    ],
    [
      'an id that is gone',
      { rooms: [{ id: 2147483647, name: 'A' }] },
      'Someone just changed the rooms. Check them and save again.',
      409,
    ],
  ])('refuses %s, and changes nothing', async (_, body, error, status = 400) => {
    const { owner, ...home } = await newHome()

    const res = await save(owner, body)

    expect(res.status).toBe(status)
    expect(res.body.error).toContain(error)
    expect(await read(owner)).toEqual(home)
  })

  test('refuses the same id twice, also on two floors', async () => {
    const { owner, rooms } = await newHome()
    const [kitchen] = rooms
    const floors = [
      { name: 'A', rooms: [kitchen] },
      { name: 'B', rooms: [kitchen] },
    ]

    expect((await save(owner, { floors })).status).toBe(400)
  })

  test('a list that is read while someone saves never has a room on a floor that is not in it', async () => {
    const { owner } = await newHome({ floors: TWO_FLOORS })
    // The save runs after the read of the floors and before the one of the rooms.
    const floorsAreRead = new Promise((resolve) => {
      Floor.addHook('afterFind', 'saveInBetween', resolve)
    })
    Room.addHook('beforeFind', 'saveInBetween', async () => {
      Room.removeHook('beforeFind', 'saveInBetween')
      await floorsAreRead
      Floor.removeHook('afterFind', 'saveInBetween')
      const attic = { name: 'Attic', rooms: [{ name: 'Loft', kind: null }] }
      await save(owner, { floors: [...TWO_FLOORS, attic] })
    })

    const during = await read(owner)
    const after = await read(owner)

    expect(during.floors.map(({ name }) => name)).toEqual(['Downstairs', 'Upstairs'])
    expect(names(during)).toEqual(['Kitchen', 'Bathroom', 'Bedroom', 'Bathroom'])
    expect(names(after)).toContain('Loft')
  })

  test('everyone sees them, an admin changes them, and another household does neither', async () => {
    const { owner, rooms } = await newHome()
    const member = await newMemberOf(owner)
    const stranger = await newUser()

    expect((await read(member)).rooms).toEqual(rooms)
    expect((await save(member, { rooms: [] })).status).toBe(403)
    expect(await read(stranger)).toEqual({ floors: [], rooms: [] })
    expect((await save(stranger, { rooms: [rooms[0]] })).status).toBe(409)
    expect((await as(stranger).get(`/api/rooms/${rooms[0].id}/stats`)).status).toBe(404)
    expect((await read(owner)).rooms).toEqual(rooms)
  })

  test('two homes that save their first rooms at the same moment both work', async () => {
    const owners = await Promise.all(Array.from({ length: 4 }, () => newUser()))

    const answers = await Promise.all(owners.map((owner) => save(owner, { rooms: HOME })))

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200])
  })
})

describe('the common chores', () => {
  test('a new household gets them with their rooms', async () => {
    const owner = await newUser()
    await as(owner).post('/api/household/leave').send({ deletesHousehold: true })
    await as(owner).post('/api/household').send({ name: 'New', starterChores: true })

    expect(await choreOf(owner, 'Vacuum')).toMatchObject({
      basePoints: 4,
      roomScope: 'home',
      roomKind: null,
      roomPoints: 1,
    })
    expect(await choreOf(owner, 'Clean the shower')).toMatchObject({
      roomScope: 'kind',
      roomKind: 'bathroom',
      roomPoints: null,
    })
    expect(await choreOf(owner, 'Make dinner')).toMatchObject({
      roomScope: 'kind',
      roomKind: 'kitchen',
      roomPoints: null,
    })
    expect(await choreOf(owner, 'Fold the laundry')).toMatchObject({
      roomScope: 'kind',
      roomKind: 'laundry-room',
      roomPoints: null,
      category: { name: 'Laundry' },
    })
    expect(await choreOf(owner, 'Change the bed sheets')).toMatchObject({
      roomKind: 'bedroom',
      roomPoints: null,
      category: { name: 'Laundry' },
    })
    expect(await choreOf(owner, 'Grocery shopping')).toMatchObject({
      roomScope: 'none',
      category: { name: 'Shopping' },
    })
  })

  test('the ones of the whole home give their own points, and 1 for each room once there are rooms', async () => {
    const owner = await newUser()
    await as(owner).post('/api/household/leave').send({ deletesHousehold: true })
    await as(owner).post('/api/household').send({ name: 'New', starterChores: true })
    const { chores } = (await as(owner).get('/api/chores')).body
    const ofHome = chores.filter(({ roomScope }) => roomScope === 'home')
    const pointsOfLogs = async () => {
      const points = {}
      for (const chore of ofHome) {
        points[chore.name] = (await logChore(owner, chore)).body.log.pointsEarned
      }
      return points
    }

    expect(await pointsOfLogs()).toEqual({
      'Tidy up': 3,
      Vacuum: 4,
      'Mop the floors': 6,
      Dust: 3,
      'Wipe the surfaces': 3,
    })
    const names = ['Kitchen', 'Bathroom']
    await save(owner, { rooms: names.map((name) => ({ name, kind: name.toLowerCase() })) })
    expect(await pointsOfLogs()).toEqual({
      'Tidy up': 2,
      Vacuum: 2,
      'Mop the floors': 2,
      Dust: 2,
      'Wipe the surfaces': 2,
    })
  })

  test('in a household from before, the first save of the rooms gives them, and only to the same names', async () => {
    const owner = await newUser()
    await createChore(owner, { name: 'Vacuum', basePoints: 4 })
    await createChore(owner, { name: 'Dust the shelves', basePoints: 1 })
    await createChore(owner, { name: 'Tidy the kitchen', basePoints: 2 })
    await createChore(owner, {
      name: 'Tidy up',
      hasOptions: true,
      options: [
        { label: 'Upstairs', points: 3 },
        { label: 'Downstairs', points: 3 },
      ],
    })

    await save(owner, { rooms: HOME })

    expect(await choreOf(owner, 'Vacuum')).toMatchObject({ roomScope: 'home', roomPoints: 1 })
    expect(await choreOf(owner, 'Tidy the kitchen')).toMatchObject({ roomKind: 'kitchen' })
    expect(await choreOf(owner, 'Dust the shelves')).toMatchObject({ roomScope: 'none' })
    expect(await choreOf(owner, 'Tidy up')).toMatchObject({ roomScope: 'none' })
  })

  test('the first save moves the laundry to its room, but not out of a category that people made', async () => {
    const owner = await newUser()
    const add = async (name, category) => {
      const { body } = await as(owner).post('/api/categories').send({ name: category })
      return createChore(owner, { name, basePoints: 3, categoryId: body.category.id })
    }
    const wash = await add('Start a wash', 'Laundry')
    await add('Fold the laundry', 'Clothes')
    await createChore(owner, {
      name: 'Hang up my laundry',
      basePoints: 1,
      categoryId: wash.categoryId,
    })
    await createChore(owner, {
      name: 'Change the bed sheets',
      basePoints: 3,
      categoryId: wash.categoryId,
    })
    const before = (await logChore(owner, wash)).body.log.pointsEarned

    const bedroom = (name) => ({ name, kind: 'bedroom' })
    const rooms = [
      { name: 'Laundry room', kind: 'laundry-room' },
      bedroom('Bedroom'),
      bedroom('Bedroom 2'),
      bedroom('Bedroom 3'),
    ]
    const home = (await save(owner, { rooms })).body

    expect(await choreOf(owner, 'Start a wash')).toMatchObject({ roomKind: 'laundry-room' })
    expect(await choreOf(owner, 'Fold the laundry')).toMatchObject({ roomScope: 'none' })
    expect(await choreOf(owner, 'Hang up my laundry')).toMatchObject({ roomScope: 'none' })

    const { log } = (await logChore(owner, wash)).body
    expect(log.rooms).toMatchObject([{ name: 'Laundry room' }])
    expect(log.pointsEarned).toBe(before)

    const sheets = await choreOf(owner, 'Change the bed sheets')
    expect((await logChore(owner, sheets)).body.error).toBe('Which bedroom? Pick one.')
    const one = await logChore(owner, sheets, { roomIds: [home.rooms[1].id] })
    const all = await logChore(owner, sheets, { roomIds: home.rooms.slice(1).map(({ id }) => id) })
    const points = one.body.log.pointsEarned
    expect(points).toBeGreaterThan(0)
    expect(all.body.log.pointsEarned).toBe(3 * points)
  })

  test('a later save changes no chore', async () => {
    const { owner } = await newHome()
    await createChore(owner, { name: 'Vacuum', basePoints: 4 })

    await save(owner, { rooms: HOME.slice(1) })

    expect(await choreOf(owner, 'Vacuum')).toMatchObject({ roomScope: 'none' })
  })

  test('a chore with no room stays that way when all rooms go and come back', async () => {
    const { owner } = await newHome()
    await createChore(owner, { name: 'Vacuum', basePoints: 4 })

    await save(owner, { rooms: [] })
    await save(owner, { rooms: [] })
    await save(owner, { rooms: [{ name: 'Attic', kind: null }] })

    expect(await choreOf(owner, 'Vacuum')).toMatchObject({ roomScope: 'none' })
    expect(await Room.count({ where: { householdId: owner.householdId } })).toBe(1)
  })
})

describe('where a chore is done', () => {
  test('an admin sets it, changes it and takes it away', async () => {
    const owner = await newUser()
    const chore = await createChore(owner, TOILET)
    const change = async (body) =>
      (await as(owner).patch(`/api/chores/${chore.id}`).send(body)).body.chore

    expect(chore).toMatchObject({ roomScope: 'kind', roomKind: 'bathroom', roomPoints: null })
    expect(await change({ roomPoints: 3 })).toMatchObject({ roomKind: 'bathroom', roomPoints: 3 })
    expect(await change({ roomScope: 'home' })).toMatchObject({ roomScope: 'home', roomKind: null })
    expect(await change({ roomScope: 'none', roomPoints: null })).toMatchObject({
      roomScope: 'none',
      roomKind: null,
      roomPoints: null,
    })
  })

  test.each([
    [{ roomScope: 'garden' }, 'roomScope must be none, home, kind or room.'],
    [{ roomScope: null }, 'roomScope must be none, home, kind or room.'],
    [{ roomScope: 'kind' }, 'Pick the kind of room.'],
    [{ roomScope: 'kind', roomKind: 'pool' }, 'The kind of room must be one of: kitchen'],
    [{ roomPoints: 101 }, 'Points for one room must be a whole number from 0 to 100.'],
    [{ roomPoints: 'many' }, 'Points for one room must be a whole number from 0 to 100.'],
  ])('refuses %j, on a new chore and on an edit', async (fields, error) => {
    const owner = await newUser()
    const chore = await createChore(owner, { name: 'Dishes', basePoints: 1 })

    const added = await as(owner)
      .post('/api/chores')
      .send({ name: 'New', basePoints: 1, ...fields })
    const changed = await as(owner).patch(`/api/chores/${chore.id}`).send(fields)

    expect([added.status, changed.status]).toEqual([400, 400])
    expect(added.body.error).toContain(error)
    expect(changed.body.error).toContain(error)
  })
})

describe('a log and its rooms', () => {
  test('one tap on Vacuum is every room but the balcony, with a point for each', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)

    const { log } = (await logChore(owner, vacuum)).body

    expect(log.rooms).toEqual(
      rooms.slice(0, 4).map(({ id, name }) => ({ id, name, floorName: null })),
    )
    expect(log).toMatchObject({ basePoints: 1, pointsEarned: 4 })
  })

  test('room by room gives the same as all at once', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })
    const vacuum = await createChore(owner, { ...VACUUM, priority: 'high' })

    for (const { id } of rooms) {
      expect((await logChore(owner, vacuum, { roomIds: [id] })).body.log.pointsEarned).toBe(3)
    }
    expect(await pointsOf(owner)).toBe(12)
    await logChore(owner, vacuum)
    expect(await pointsOf(owner)).toBe(24)
  })

  test('a floor, an amount and a balcony that was picked', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)

    const roomIds = [rooms[4].id, rooms[0].id, rooms[0].id]
    const { log } = (await logChore(owner, vacuum, { roomIds, quantity: 3 })).body

    expect(log.rooms.map(({ name }) => name)).toEqual(['Kitchen', 'Balcony'])
    expect(log.pointsEarned).toBe(6)
  })

  test('a toilet knows its bathroom when there is one', async () => {
    const { owner } = await newHome()
    const toilet = await createChore(owner, TOILET)

    const { log } = (await logChore(owner, toilet)).body

    expect(log.rooms.map(({ name }) => name)).toEqual(['Bathroom'])
    expect(log).toMatchObject({ basePoints: 2, pointsEarned: 4 })
  })

  test('with two bathrooms it asks which, and both give twice', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })
    const toilet = await createChore(owner, TOILET)

    const open = await logChore(owner, toilet)
    expect(open.status).toBe(409)
    expect(open.body.error).toBe('Which bathroom? Pick one.')

    const roomIds = [rooms[1].id, rooms[3].id]
    const { log } = (await logChore(owner, toilet, { roomIds })).body
    expect(log.rooms.map(({ name, floorName }) => [name, floorName])).toEqual([
      ['Bathroom', 'Downstairs'],
      ['Bathroom', 'Upstairs'],
    ])
    expect(log.pointsEarned).toBe(8)
  })

  test("a chore of the bedroom is done in a kids' room too, each for the points of one room", async () => {
    const kids = { name: "Kids' room", kind: 'kids-room' }
    const { owner, rooms } = await newHome({ rooms: [HOME[1], kids] })
    const bedroom = { priority: 'low', roomScope: 'kind', roomKind: 'bedroom' }
    const sheets = await createChore(owner, {
      name: 'Change the bed sheets',
      ...bedroom,
      basePoints: 3,
    })
    const toys = { name: 'Sort the toys', basePoints: 1, roomScope: 'kind', roomKind: 'kids-room' }
    const sorting = await createChore(owner, toys)

    expect((await logChore(owner, sheets)).body.error).toBe('Which bedroom? Pick one.')
    const { log } = (await logChore(owner, sheets, { roomIds: [rooms[1].id] })).body
    expect(log.rooms).toMatchObject([{ name: "Kids' room" }])
    expect(log.pointsEarned).toBe(3)
    expect((await choreOf(owner, sheets.name)).lastByRoom).toMatchObject([{ roomId: rooms[1].id }])

    // Not the other way round.
    const inBedroom = await logChore(owner, sorting, { roomIds: [rooms[0].id] })
    expect(inBedroom.body.error).toBe('This chore is not done in "Bedroom".')

    // With no other bedroom, there is nothing to ask.
    await save(owner, { rooms: [rooms[1]] })
    expect((await logChore(owner, sheets)).body.log.rooms).toMatchObject([{ name: "Kids' room" }])
  })

  test('refuses a room that does not fit', async () => {
    const { owner, rooms } = await newHome()
    const { rooms: others } = await newHome()
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    const vacuum = await createChore(owner, VACUUM)
    const toilet = await createChore(owner, TOILET)
    const errorOf = async (chore, roomIds) => {
      const res = await logChore(owner, chore, { roomIds })
      return [res.status, res.body.error]
    }

    expect(await errorOf(dishes, [rooms[0].id])).toEqual([409, 'This chore is not done in a room.'])
    expect(await errorOf(toilet, [rooms[0].id])).toEqual([
      409,
      'This chore is not done in "Kitchen".',
    ])
    const gone = [409, 'That room is not in this home any more.']
    expect(await errorOf(vacuum, [others[0].id])).toEqual(gone)
    expect(await errorOf(vacuum, [rooms[0].id, 'x'])).toEqual(gone)
    expect(await errorOf(vacuum, 'all')).toEqual([400, 'roomIds must be a list of ids.'])
    expect(await pointsOf(owner)).toBe(0)
  })

  test('a home without rooms logs as before', async () => {
    const owner = await newUser()
    for (const chore of [VACUUM, TOILET]) {
      const { log } = (await logChore(owner, await createChore(owner, chore))).body
      expect(log.rooms).toEqual([])
      expect(log.pointsEarned).toBe(4)
    }
  })

  test('the pick of a list gives its points for each room, and one that follows the chore those of a room', async () => {
    const { owner } = await newHome()
    const chore = await createChore(owner, {
      ...VACUUM,
      hasOptions: true,
      membersAddOptions: true,
      options: [{ label: 'Quick' }, { label: 'Wet', points: 3 }],
    })
    const pointsWith = async (option) =>
      (await logChore(owner, chore, { selectedOptionId: option.id })).body.log.pointsEarned

    expect(await pointsWith(chore.options[0])).toBe(4)
    expect(await pointsWith(chore.options[1])).toBe(12)
    expect(await pointsOf(owner)).toBe(16)
  })

  test('the first rooms of a home change no old log', async () => {
    const owner = await newUser()
    const vacuum = await createChore(owner, { name: 'Vacuum', basePoints: 4 })
    await logChore(owner, vacuum)

    await save(owner, { rooms: HOME })

    expect(await pointsOf(owner)).toBe(4)
    await logChore(owner, vacuum)
    expect(await pointsOf(owner)).toBe(8)
  })

  test('a log keeps its rooms when one comes, gets a new name or goes', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    await logChore(owner, vacuum)

    const [kitchen, bedroom] = rooms
    await save(owner, {
      rooms: [{ ...bedroom, name: 'Attic' }, kitchen, { name: 'Office', kind: 'office' }],
    })

    const [log] = (await as(owner).get('/api/logs/page')).body.logs
    expect(log.rooms.map(({ name }) => name).sort()).toEqual([
      'Attic',
      'Bathroom',
      'Kitchen',
      'Sauna',
    ])
    expect(log.pointsEarned).toBe(4)
    expect(await pointsOf(owner)).toBe(4)
    expect(names(await read(owner))).toEqual(['Attic', 'Kitchen', 'Office'])
    // The balcony had no log, so only that one is really gone.
    expect(await Room.count({ where: { householdId: owner.householdId, isActive: false } })).toBe(2)

    // A removed room comes back under its name, with its logs.
    const back = (await save(owner, { rooms: [{ name: 'bathroom', kind: 'bathroom' }] })).body
    expect(back.rooms[0].id).toBe(rooms[2].id)
  })

  test('the points agree everywhere: the log, the board, the top chores and the winners', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, { ...VACUUM, roomPoints: 2, priority: 'medium' })
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 3 })
    const lastYear = `${new Date().getFullYear() - 1}-03-10T10:00:00Z`
    const logs = [
      await logLongAgo(owner, vacuum, { doneAt: lastYear }),
      await logLongAgo(owner, vacuum, {
        doneAt: lastYear,
        quantity: 2,
        roomIds: [rooms[0].id],
      }),
      await logLongAgo(owner, dishes, { doneAt: lastYear }),
    ]

    // 4 rooms x 2 x medium, 1 room x 2 x medium x 2 times, and the dishes.
    expect(logs.map((res) => res.body.log.pointsEarned)).toEqual([16, 8, 3])
    expect(await pointsOf(owner)).toBe(27)
    const top = await as(owner).get(`/api/household/members/${owner.id}/top-chores?period=all`)
    expect(top.body.chores).toMatchObject([
      { name: 'Vacuum', times: 3, points: 24 },
      { name: 'Dishes', times: 1, points: 3 },
    ])
    const winners = (await as(owner).get('/api/household/winners')).body.months
    expect(winners).toMatchObject([{ points: 27 }])
  })

  test('the logs of today on Chores say their rooms', async () => {
    const { owner } = await newHome()
    const member = await newMemberOf(owner)
    const toilet = await createChore(owner, TOILET)
    await logChore(owner, toilet)
    await logChore(member, toilet)

    const { myLogsToday, othersToday } = await choreOf(owner, TOILET.name)

    const bathroom = [{ id: expect.any(Number), name: 'Bathroom', floorName: null }]
    expect(myLogsToday[0].rooms).toEqual(bathroom)
    expect(othersToday[0].rooms).toEqual(bathroom)
  })

  test('the answer says when you did it before on that day, in one log with all of the same rooms', async () => {
    const { owner, rooms } = await newHome()
    const partner = await newMemberOf(owner)
    const vacuum = await createChore(owner, VACUUM)
    const [kitchen, bedroom] = rooms.map(({ id }) => id)
    const log = async (user, hour, roomIds) => {
      const doneAt = `2026-09-01T${hour}:00:00.000Z`
      return (await logLongAgo(user, vacuum, { doneAt, roomIds })).body.sameDay
    }

    await log(owner, '08', [kitchen, bedroom])
    await log(owner, '09', [bedroom])
    await log(partner, '10', [kitchen])

    expect((await log(owner, '11', [kitchen])).myLastAt).toBe('2026-09-01T08:00:00.000Z')
    expect((await log(owner, '12', [kitchen, bedroom])).myLastAt).toBe('2026-09-01T08:00:00.000Z')
    expect((await log(partner, '13', [bedroom])).myLastAt).toBeNull()
  })

  test('a page of logs reads all rooms in one query', async () => {
    const { owner } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    for (let i = 0; i < 5; i += 1) {
      await logChore(owner, vacuum)
    }

    const queries = []
    sequelize.options.logging = (sql) => queries.push(sql)
    const res = await as(owner).get('/api/logs/page')
    sequelize.options.logging = false

    expect(res.body.logs.map(({ rooms }) => rooms.length)).toEqual([4, 4, 4, 4, 4])
    expect(queries.filter((sql) => sql.includes('log_rooms'))).toHaveLength(1)
  })

  test('the same log sent twice is one, with the rooms of the first try', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    const log = { requestId: 'rooms-twice', roomIds: [rooms[0].id] }

    const [first, second] = await Promise.all([
      logChore(owner, vacuum, log),
      logChore(owner, vacuum, log),
    ])
    await save(owner, { rooms: rooms.slice(1) })
    const later = await logChore(owner, vacuum, log)

    for (const res of [first, second, later]) {
      expect(res.status).toBe(201)
      expect(res.body.log.rooms).toMatchObject([{ id: rooms[0].id }])
    }
    expect(await pointsOf(owner)).toBe(1)
  })

  test('a log that is being saved while its room is removed keeps the room', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    const transaction = await sequelize.transaction()
    const log = await Log.create({ choreId: vacuum.id, userId: owner.id }, { transaction })
    const place = { logId: log.id, roomId: rooms[0].id }
    await LogRoom.create(place, { transaction })

    const saving = save(owner, { rooms: rooms.slice(1) }).then((res) => res)
    await new Promise((resolve) => setTimeout(resolve, 300))
    await transaction.commit()

    expect((await saving).status).toBe(200)
    const [listed] = (await as(owner).get('/api/logs/page')).body.logs
    expect(listed.rooms).toMatchObject([{ id: rooms[0].id }])
  })
})

describe('a room that goes at the same moment as a log', () => {
  // An admin takes the kitchen out after the log read the rooms, just before it is written.
  async function logWhileKitchenGoes(user, rooms, chore, body) {
    let isGone = false
    Log.addHook('beforeCreate', 'kitchenGoes', async () => {
      if (!isGone) {
        isGone = true
        await save(user, { rooms: rooms.slice(1) })
      }
    })
    try {
      return await logChore(user, chore, body)
    } finally {
      Log.removeHook('beforeCreate', 'kitchenGoes')
    }
  }

  test('one for the whole home counts for the rooms of now', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)

    const res = await logWhileKitchenGoes(owner, rooms, vacuum)

    expect(res.status).toBe(201)
    expect(names(res.body.log)).toEqual(['Bedroom', 'Bathroom', 'Sauna'])
    expect(await Log.count({ where: { choreId: vacuum.id } })).toBe(1)
  })

  test('one that names the room says that it is gone, not the chore', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)

    const res = await logWhileKitchenGoes(owner, rooms, vacuum, { roomIds: [rooms[0].id] })

    expect([res.status, res.body.error]).toEqual([409, 'That room is not in this home any more.'])
  })
})

describe('a chore of one room', () => {
  // The sauna, with a chore that is done there.
  async function homeWithSauna(fields = {}) {
    const { owner, rooms } = await newHome()
    const sauna = rooms[3]
    const chore = { name: 'Clean the sauna', basePoints: 2, roomScope: 'room', roomId: sauna.id }
    return { owner, rooms, sauna, chore: await createChore(owner, { ...chore, ...fields }) }
  }

  test('one tap logs that room, with the points of the chore', async () => {
    const { owner, rooms, sauna, chore } = await homeWithSauna()
    expect(chore).toMatchObject({ roomScope: 'room', roomKind: null, roomId: sauna.id })

    const { log } = (await logChore(owner, chore)).body
    expect(log.rooms).toEqual([{ id: sauna.id, name: 'Sauna', floorName: null }])
    expect(log).toMatchObject({ basePoints: 2, pointsEarned: 2, isWholeHome: false })

    expect((await logChore(owner, chore, { roomIds: [sauna.id] })).status).toBe(201)
    const other = await logChore(owner, chore, { roomIds: [rooms[0].id] })
    expect([other.status, other.body.error]).toEqual([409, 'This chore is not done in "Kitchen".'])
  })

  test('an admin moves it, and another place forgets the room', async () => {
    const { owner, rooms, chore } = await homeWithSauna()
    const change = async (body) =>
      (await as(owner).patch(`/api/chores/${chore.id}`).send(body)).body.chore

    expect(await change({ roomId: rooms[4].id })).toMatchObject({ roomId: rooms[4].id })
    expect(await change({ roomScope: 'home' })).toMatchObject({ roomScope: 'home', roomId: null })
    expect(await change({ roomId: rooms[4].id })).toMatchObject({ roomId: null })
    expect(await change({ roomScope: 'room', roomId: rooms[0].id })).toMatchObject({
      roomScope: 'room',
      roomId: rooms[0].id,
    })
  })

  test('refuses no room, and one that is not in this home', async () => {
    const { owner, chore } = await homeWithSauna()
    const { rooms: others } = await newHome()
    const gone = 'That room is not in this home any more.'

    const send = { name: 'New', basePoints: 1, roomScope: 'room' }
    const without = await as(owner).post('/api/chores').send(send)
    expect([without.status, without.body.error]).toEqual([400, 'Pick the room.'])
    for (const [roomId, error] of [
      [null, 'Pick the room.'],
      ['x', gone],
      [others[0].id, gone],
    ]) {
      const added = await as(owner)
        .post('/api/chores')
        .send({ ...send, roomId })
      const changed = await as(owner).patch(`/api/chores/${chore.id}`).send({ roomId })
      expect([added.status, added.body.error]).toEqual([400, error])
      expect([changed.status, changed.body.error]).toEqual([400, error])
    }
  })

  test.each([false, true])(
    'after its room is removed, it is a chore of no room (logged there: %s)',
    async (isLogged) => {
      const { owner, rooms, sauna, chore } = await homeWithSauna()
      if (isLogged) {
        await logChore(owner, chore)
      }
      await save(owner, { rooms: rooms.filter(({ id }) => id !== sauna.id) })

      expect(await choreOf(owner, chore.name)).toMatchObject({
        roomScope: 'room',
        roomId: isLogged ? sauna.id : null,
        lastByRoom: [],
      })
      const { log } = (await logChore(owner, chore)).body
      expect(log.rooms).toEqual([])
      expect(log.pointsEarned).toBe(2)

      // Everything but its place can still change.
      const path = `/api/chores/${chore.id}`
      const renamed = await as(owner).patch(path).send({ name: 'Sweep' })
      expect([renamed.status, renamed.body.chore.name]).toEqual([200, 'Sweep'])
      const added = await as(owner).post(`${path}/options`).send({ label: 'Quick' })
      expect(added.status).toBe(201)
    },
  )

  test('a room that comes back brings its chore back', async () => {
    const { owner, rooms, sauna, chore } = await homeWithSauna()
    await logChore(owner, chore)
    await save(owner, { rooms: rooms.slice(0, 3) })
    await save(owner, { rooms: [...rooms.slice(0, 3), { name: 'Sauna' }] })

    const { log } = (await logChore(owner, chore)).body
    expect(log.rooms).toMatchObject([{ id: sauna.id }])
  })

  test('the first name of its list gives the points of the chore in that room', async () => {
    const { owner, chore } = await homeWithSauna()
    const { option } = (
      await as(owner).post(`/api/chores/${chore.id}/options`).send({ label: 'Oil' })
    ).body

    const { log } = (await logChore(owner, chore, { selectedOptionId: option.id })).body
    expect(log.rooms).toHaveLength(1)
    expect(log.pointsEarned).toBe(2)
  })

  test('a log that is being saved while the room is deleted, and the save of the rooms, both work', async () => {
    const { owner, rooms, sauna, chore } = await homeWithSauna()

    const answers = await Promise.all([
      ...Array.from({ length: 4 }, () => logChore(owner, chore)),
      save(owner, { rooms: rooms.filter(({ id }) => id !== sauna.id) }),
    ])

    expect(answers.map(({ status }) => status)).toEqual([201, 201, 201, 201, 200])
  })
})

describe('two chores with one name in two rooms', () => {
  test('say their place in each list, and another chore does not', async () => {
    const { owner, rooms } = await newHome()
    const sheets = { name: 'Change the bed sheets', basePoints: 3, roomScope: 'room' }
    const first = await createChore(owner, { ...sheets, roomId: rooms[1].id })
    const second = await createChore(owner, { ...sheets, roomId: rooms[3].id })
    const vacuum = await createChore(owner, VACUUM)
    const { log } = (await logChore(owner, first)).body
    await logChore(owner, second)
    await logChore(owner, vacuum)
    const get = async (path) => (await as(owner).get(path)).body
    const placesIn = (chores) =>
      new Map(chores.map(({ id, sharesName, roomId }) => [id, [sharesName, roomId]]))
    const all = new Map([
      [first.id, [true, rooms[1].id]],
      [second.id, [true, rooms[3].id]],
      [vacuum.id, [false, null]],
    ])

    const top = `/api/household/members/${owner.id}/top-chores?period=all`
    expect(log.chore.sharesName).toBe(true)
    expect(placesIn((await get('/api/stats?period=all')).chores)).toEqual(all)
    expect(placesIn((await get(top)).chores)).toEqual(all)
    expect(placesIn((await get('/api/chores')).chores)).toEqual(all)
    const logs = (await get('/api/logs/page')).logs
    expect(placesIn(logs.map(({ chore }) => chore))).toEqual(all)

    // Only one of them can be meant on the page of its room.
    const { chores } = await get(`/api/rooms/${rooms[1].id}/stats?period=all`)
    expect(placesIn(chores).get(first.id)).toEqual([false, rooms[1].id])

    // The logs of an archived one stay in the numbers, but it is not in the list to log from.
    await as(owner).patch(`/api/chores/${second.id}/archive`)
    expect(placesIn((await get('/api/stats?period=all')).chores)).toEqual(all)
    expect(placesIn((await get('/api/chores/archived')).chores)).toEqual(
      new Map([[second.id, [true, rooms[3].id]]]),
    )
    expect(placesIn((await get('/api/chores')).chores).get(first.id)[0]).toBe(false)
  })
})

describe('the last log in each room', () => {
  test('says who did a chore last there and when, in the order of the rooms', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })
    const member = await newMemberOf(owner, 'Mia')
    const vacuum = await createChore(owner, VACUUM)
    expect((await choreOf(owner, 'Vacuum')).lastByRoom).toEqual([])

    const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    const all = (await logChore(owner, vacuum, { doneAt: ago(3) })).body.log
    const later = (
      await logChore(member, vacuum, { doneAt: ago(1), roomIds: [rooms[2].id, rooms[0].id] })
    ).body.log
    // Typed in last, but done before.
    await logChore(owner, vacuum, { doneAt: ago(2), roomIds: [rooms[0].id] })
    // The same second: the one typed in last.
    await logChore(member, vacuum, { doneAt: all.doneAt, roomIds: [rooms[3].id] })

    const by = (user, username, roomId, { doneAt }) => ({
      roomId,
      doneAt,
      userId: user.id,
      username,
      others: [],
    })
    expect((await choreOf(owner, 'Vacuum')).lastByRoom).toEqual([
      by(member, 'Mia', rooms[0].id, later),
      by(owner, 'tester', rooms[1].id, all),
      by(member, 'Mia', rooms[2].id, later),
      {
        ...by(member, 'Mia', rooms[3].id, all),
        others: [{ userId: owner.id, username: 'tester' }],
      },
    ])
  })

  test('says everybody who did it there on that day of the household, each one once', async () => {
    const { owner, rooms } = await newHome()
    const mia = await newMemberOf(owner, 'Mia')
    const leo = await newMemberOf(owner, 'Leo')
    const vacuum = await createChore(owner, VACUUM)
    const here = { roomIds: [rooms[0].id] }
    // The day of the home in Oslo, so just after and just before midnight there.
    const day = DateTime.now().setZone('Europe/Oslo').minus({ days: 7 }).startOf('day')
    const at = (time) => ({ doneAt: time.toUTC().toISO() })
    await logChore(leo, vacuum, { ...here, ...at(day.minus({ minutes: 1 })) })
    await logChore(owner, vacuum, { ...here, ...at(day.plus({ minutes: 1 })) })
    await logChore(mia, vacuum, { ...here, ...at(day.plus({ hours: 9 })) })
    await logChore(owner, vacuum, { ...here, ...at(day.plus({ hours: 10 })) })
    await logChore(mia, vacuum, { ...here, ...at(day.plus({ hours: 18 })) })
    // The same day in another room.
    await logChore(leo, vacuum, { roomIds: [rooms[1].id], ...at(day.plus({ hours: 12 })) })

    const { lastByRoom } = await choreOf(leo, 'Vacuum')
    expect(lastByRoom).toMatchObject([
      { username: 'Mia', others: [{ userId: owner.id, username: 'tester' }] },
      { username: 'Leo', others: [] },
    ])
  })

  test('has only the rooms where the chore is done now, and a deleted account has no name', async () => {
    const { owner, rooms } = await newHome()
    const member = await newMemberOf(owner, 'Mia')
    const vacuum = await createChore(owner, VACUUM)
    await logChore(member, vacuum, { roomIds: rooms.map(({ id }) => id) })
    await as(member).delete('/api/auth/me').send({ currentPassword: member.password })
    const roomsAfter = async (place) => {
      await as(owner).patch(`/api/chores/${vacuum.id}`).send(place)
      return (await choreOf(owner, 'Vacuum')).lastByRoom.map(({ roomId }) => roomId)
    }

    expect((await choreOf(owner, 'Vacuum')).lastByRoom).toHaveLength(5)
    expect((await choreOf(owner, 'Vacuum')).lastByRoom[0].username).toBe('Deleted member')
    expect(await roomsAfter({ roomScope: 'kind', roomKind: 'bathroom' })).toEqual([rooms[2].id])
    expect(await roomsAfter({ roomScope: 'room', roomId: rooms[4].id })).toEqual([rooms[4].id])
    expect(await roomsAfter({ roomScope: 'none' })).toEqual([])
  })

  test('leaves out a removed room, a log that was taken back, and other chores and homes', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    const toilet = await createChore(owner, TOILET)
    const { owner: stranger } = await newHome()
    await logChore(stranger, await createChore(stranger, VACUUM))
    const roomIds = rooms.slice(0, 2).map(({ id }) => id)
    await logChore(owner, vacuum, { roomIds })
    const { log } = (await logChore(owner, vacuum, { roomIds: [rooms[2].id] })).body

    await as(owner).delete(`/api/logs/${log.id}`)
    await save(owner, { rooms: rooms.slice(1) })

    const { lastByRoom } = await choreOf(owner, 'Vacuum')
    expect(lastByRoom.map(({ roomId }) => roomId)).toEqual([rooms[1].id])
    expect(await choreOf(owner, toilet.name)).toMatchObject({ lastByRoom: [] })
  })
})

describe('a log of the whole home', () => {
  test('stays one when a room comes or goes', async () => {
    const { owner, rooms } = await newHome()
    const vacuum = await createChore(owner, VACUUM)
    const logged = async (body) => (await logChore(owner, vacuum, body)).body.log.isWholeHome
    const idsOf = (list) => list.map(({ id }) => id)

    expect(await logged()).toBe(true)
    expect(await logged({ roomIds: idsOf(rooms.slice(0, 4)) })).toBe(true)
    expect(await logged({ roomIds: idsOf(rooms.slice(0, 3)) })).toBe(false)
    expect(await logged({ roomIds: idsOf(rooms) })).toBe(false)

    await save(owner, { rooms: [...rooms.slice(1), { name: 'Office', kind: 'office' }] })

    const { logs } = (await as(owner).get('/api/logs/page')).body
    expect(logs.map(({ isWholeHome }) => isWholeHome)).toEqual([false, false, true, true])
    expect((await choreOf(owner, 'Vacuum')).myLogsToday[0].isWholeHome).toBe(false)
  })

  test('is not one in a home with no rooms, or with only one', async () => {
    for (const rooms of [[], [{ name: 'Living room', kind: 'living-room' }]]) {
      const { owner } = await newHome({ rooms })
      const res = await logChore(owner, await createChore(owner, VACUUM))
      expect(res.body.log.isWholeHome).toBe(false)
    }
  })
})

describe('the categories of a home with rooms', () => {
  async function addCategory(user, name) {
    return (await as(user).post('/api/categories').send({ name })).body.category
  }
  const categoryNames = async (user) =>
    (await as(user).get('/api/categories')).body.categories.map(({ name }) => name)

  test('the first rooms put the chores of "kitchen" in the kitchen, and leave the other categories', async () => {
    const owner = await newUser()
    const [kitchen, dishes] = [
      await addCategory(owner, 'kitchen'),
      await addCategory(owner, 'Dishes'),
    ]
    const chore = (name, category, fields) =>
      createChore(owner, { name, basePoints: 2, categoryId: category.id, ...fields })
    const list = { hasOptions: true, options: [{ label: 'Oven', points: 6 }] }
    await chore('Deep clean', kitchen, list)
    await chore('Odd job', kitchen, { roomPoints: 9 })
    await chore('Wash the dishes', dishes)
    expect(await categoryNames(owner)).toEqual(['Dishes', 'kitchen'])

    await save(owner, { rooms: HOME })

    expect(await choreOf(owner, 'Deep clean')).toMatchObject({ roomKind: 'kitchen' })
    expect(await choreOf(owner, 'Odd job')).toMatchObject({ roomScope: 'none' })
    expect(await choreOf(owner, 'Wash the dishes')).toMatchObject({ roomScope: 'none' })
    const deepClean = await choreOf(owner, 'Deep clean')
    const log = { selectedOptionId: deepClean.options[0].id }
    expect((await logChore(owner, deepClean, log)).body.log.pointsEarned).toBe(6)
  })

  test('"Kitchen" goes from the list when no chore stands in it, and comes back without the room', async () => {
    const { owner, rooms } = await newHome()
    const kitchen = await addCategory(owner, 'Kitchen')
    await addCategory(owner, 'Hallway')
    const chore = await createChore(owner, {
      name: 'Dishes',
      basePoints: 1,
      categoryId: kitchen.id,
    })
    expect(await categoryNames(owner)).toEqual(['Hallway', 'Kitchen'])

    await as(owner)
      .patch(`/api/chores/${chore.id}`)
      .send({ roomScope: 'kind', roomKind: 'kitchen' })
    expect(await categoryNames(owner)).toEqual(['Hallway'])

    await save(owner, { rooms: rooms.slice(1) })
    expect(await categoryNames(owner)).toEqual(['Hallway', 'Kitchen'])
  })

  test('"Cleaning" goes when all of its chores moved to the whole home, an empty category stays', async () => {
    const { owner } = await newHome()
    const cleaning = await addCategory(owner, 'Cleaning')
    await addCategory(owner, 'Garden')
    const inCleaning = { basePoints: 1, categoryId: cleaning.id }
    const vacuum = await createChore(owner, { ...VACUUM, ...inCleaning })
    const windows = await createChore(owner, { name: 'Windows', ...inCleaning })
    expect(await categoryNames(owner)).toEqual(['Cleaning', 'Garden'])

    await as(owner).patch(`/api/chores/${windows.id}`).send({ roomScope: 'home' })
    expect(await categoryNames(owner)).toEqual(['Garden'])

    await as(owner).patch(`/api/chores/${vacuum.id}`).send({ roomScope: 'none' })
    expect(await categoryNames(owner)).toEqual(['Cleaning', 'Garden'])
  })
})

describe('a room with the name of a category', () => {
  const OTHERS = [
    { name: 'Kitchen', kind: 'kitchen' },
    { name: 'Shed', kind: null },
  ]
  const GARDEN = { name: 'Garden', kind: null }

  // A home with the category "Garden" and its chores: grass, hose (archived), odd (other points for a
  // room), pots (in the whole home) and bins (in the shed). Each one has a log.
  async function homeWithGarden() {
    const { owner, rooms } = await newHome({ rooms: OTHERS })
    const answer = await as(owner).post('/api/categories').send({ name: 'Garden' })
    const categoryId = answer.body.category.id
    const inGarden = (name, fields) =>
      createChore(owner, { name, basePoints: 4, priority: 'medium', categoryId, ...fields })
    const chores = {
      grass: await inGarden('Cut grass'),
      hose: await inGarden('Roll up the hose'),
      odd: await inGarden('Odd job', { roomPoints: 9 }),
      pots: await inGarden('Water the pots', { roomScope: 'home', roomPoints: 1 }),
      bins: await inGarden('Empty the bins', { roomScope: 'room', roomId: rooms[1].id }),
    }
    for (const chore of Object.values(chores)) {
      await logChore(owner, chore, { quantity: 2 })
    }
    await as(owner).patch(`/api/chores/${chores.hose.id}/archive`)
    return { owner, rooms, chores }
  }

  // { chore name: the name of its one room, or its roomScope }, also of the archived ones.
  async function placesOf(owner) {
    const chores = await Chore.findAll({
      where: { householdId: owner.householdId },
      include: ['room'],
    })
    return Object.fromEntries(
      chores.map((chore) => [chore.name, chore.room?.name ?? chore.roomScope]),
    )
  }

  async function pointsOfLogs(owner) {
    const { logs } = (await as(owner).get('/api/logs/page')).body
    return logs.map(({ id, pointsEarned }) => [id, pointsEarned])
  }

  const categoryNames = async (user) =>
    (await as(user).get('/api/categories')).body.categories.map(({ name }) => name)

  test('a new one takes the chores of the category with no place, and no log gets other points', async () => {
    const { owner, rooms, chores } = await homeWithGarden()
    const before = [await pointsOfLogs(owner), await pointsOf(owner)]
    expect(before[0]).toHaveLength(5)

    const saved = await save(owner, { rooms: [...rooms, { name: '  gARDEN ' }] })

    expect(saved.status).toBe(200)
    expect(await placesOf(owner)).toEqual({
      'Cut grass': 'gARDEN',
      'Roll up the hose': 'gARDEN',
      'Odd job': 'none',
      'Water the pots': 'home',
      'Empty the bins': 'Shed',
    })
    expect([await pointsOfLogs(owner), await pointsOf(owner)]).toEqual(before)

    const garden = saved.body.rooms[2]
    const { log } = (await logChore(owner, chores.grass)).body
    expect(log.rooms).toMatchObject([{ id: garden.id }])
    expect(log.pointsEarned).toBe(8)
  })

  test('in the first save too, where a common chore still gets the place of its own', async () => {
    const owner = await newUser()
    const { body } = await as(owner).post('/api/categories').send({ name: 'Garden' })
    const inGarden = { basePoints: 4, categoryId: body.category.id }
    await createChore(owner, { name: 'Cut grass', ...inGarden })
    await createChore(owner, { name: 'Vacuum', ...inGarden })

    await save(owner, { rooms: [...OTHERS, GARDEN] })

    expect(await placesOf(owner)).toEqual({ 'Cut grass': 'Garden', Vacuum: 'home' })
    expect(await categoryNames(owner)).toEqual([])
  })

  test('a chore that someone took out of the room stays out while the room is there', async () => {
    const { owner, rooms, chores } = await homeWithGarden()
    const saved = (await save(owner, { rooms: [...rooms, GARDEN] })).body
    await as(owner).patch(`/api/chores/${chores.grass.id}`).send({ roomScope: 'none' })

    await save(owner, { rooms: [...saved.rooms, { name: 'Attic' }] })

    expect(await placesOf(owner)).toMatchObject({ 'Cut grass': 'none' })
  })

  test.each([false, true])(
    'without the room its chores stand in the category again, and the room can come back (logged there: %s)',
    async (isLogged) => {
      const { owner, rooms, chores } = await homeWithGarden()
      await as(owner).patch(`/api/chores/${chores.odd.id}/archive`)
      await save(owner, { rooms: [...rooms, GARDEN] })
      if (isLogged) {
        await logChore(owner, chores.grass)
      }
      expect(await categoryNames(owner)).toEqual([])
      const before = await pointsOfLogs(owner)

      await save(owner, { rooms })
      expect(await categoryNames(owner)).toEqual(['Garden'])
      const rake = await createChore(owner, {
        name: 'Rake leaves',
        basePoints: 1,
        categoryId: chores.grass.categoryId,
      })

      await save(owner, { rooms: [...rooms, GARDEN] })
      expect(await placesOf(owner)).toMatchObject({ 'Cut grass': 'Garden', [rake.name]: 'Garden' })
      expect(await categoryNames(owner)).toEqual([])
      expect(await pointsOfLogs(owner)).toEqual(before)
    },
  )

  test('a room that gets the name of the category takes them, also from a removed "Garden"', async () => {
    const { owner, rooms, chores } = await homeWithGarden()
    await save(owner, { rooms: [...rooms, GARDEN] })
    await logChore(owner, chores.grass)
    await save(owner, { rooms })

    await save(owner, { rooms: [rooms[0], { ...rooms[1], name: 'Garden' }] })

    const grass = await choreOf(owner, 'Cut grass')
    expect([grass.roomScope, grass.roomId]).toEqual(['room', rooms[1].id])
  })

  test('a room of a kind that the app knows, and one with that name on two floors, take none', async () => {
    const { owner, rooms } = await homeWithGarden()
    await save(owner, { rooms: [...rooms, { name: 'Garden', kind: 'balcony' }] })
    expect(await placesOf(owner)).toMatchObject({ 'Cut grass': 'none' })

    const floors = [
      { name: 'Downstairs', rooms: [...rooms, GARDEN] },
      { name: 'Upstairs', rooms: [GARDEN] },
    ]
    expect((await save(owner, { floors })).status).toBe(200)
    expect(await placesOf(owner)).toMatchObject({ 'Cut grass': 'none' })
  })

  test('a new "Study" takes the chores of the category "Study", also as the office that it is', async () => {
    const { owner, rooms } = await newHome({ rooms: OTHERS })
    const { body } = await as(owner).post('/api/categories').send({ name: 'Study' })
    const desk = { name: 'Tidy the desk', basePoints: 2, categoryId: body.category.id }
    await createChore(owner, desk)

    await save(owner, { rooms: [...rooms, { name: 'Study', kind: 'office' }] })

    expect(await placesOf(owner)).toEqual({ 'Tidy the desk': 'Study' })
  })

  test('the archived chores stay in their order', async () => {
    const { owner, rooms, chores } = await homeWithGarden()
    const { updatedAt } = await Chore.findByPk(chores.hose.id)

    await save(owner, { rooms: [...rooms, GARDEN] })

    expect((await Chore.findByPk(chores.hose.id)).updatedAt).toEqual(updatedAt)
  })

  test('logs at the same moment and the save of the rooms all work', async () => {
    const { owner, rooms, chores } = await homeWithGarden()

    const answers = await Promise.all([
      ...[chores.grass, chores.odd, chores.pots, chores.bins].map((c) => logChore(owner, c)),
      save(owner, { rooms: [rooms[0], GARDEN] }),
      ...[chores.grass, chores.odd, chores.pots].map((c) => logChore(owner, c)),
    ])

    expect(answers.map(({ status }) => status)).toEqual([201, 201, 201, 201, 200, 201, 201, 201])
  })
})

describe('the numbers of the rooms', () => {
  test('the list has its floors, and says when the home has logs from before the rooms', async () => {
    const owner = await newUser()
    const vacuum = await createChore(owner, VACUUM)
    const dishes = await createChore(owner, { name: 'Dishes', basePoints: 1 })
    const logs = [await logChore(owner, dishes), await logChore(owner, vacuum)]
    const [ofDishes, ofVacuum] = logs.map((res) => res.body.log.id)
    const makeOlder = (id) =>
      sequelize.query('UPDATE logs SET createdAt = createdAt - INTERVAL 1 HOUR WHERE id = ?', {
        replacements: [id],
      })
    const readStats = async () => (await as(owner).get('/api/rooms/stats')).body
    expect(await readStats()).toEqual({ floors: [], rooms: [], hasOlderLogs: false })
    const { floors } = (await save(owner, { floors: TWO_FLOORS })).body
    // On a busy computer the rooms are saved a second after the logs. Here they count as the same moment.
    await sequelize.query(
      'UPDATE rooms SET createdAt = (SELECT createdAt FROM logs WHERE id = ?) WHERE householdId = ?',
      { replacements: [ofDishes, owner.householdId] },
    )

    // The dishes are done in no room, so nobody looks for them here.
    await makeOlder(ofDishes)
    expect(await readStats()).toMatchObject({ floors, hasOlderLogs: false })
    await makeOlder(ofVacuum)
    expect(await readStats()).toMatchObject({ floors, hasOlderLogs: true })
  })

  test('the last log of each room, in order', async () => {
    const { owner, rooms } = await newHome({ floors: TWO_FLOORS })
    const member = await newMemberOf(owner, 'Mia')
    const vacuum = await createChore(owner, VACUUM)
    const toilet = await createChore(owner, TOILET)
    const empty = (await as(owner).get('/api/rooms/stats')).body.rooms
    expect(empty.map(({ last }) => last)).toEqual([null, null, null, null])

    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    await logChore(owner, vacuum, {
      roomIds: rooms.slice(0, 3).map(({ id }) => id),
      doneAt: yesterday,
    })
    await logChore(member, toilet, { roomIds: [rooms[1].id] })

    const res = await as(owner).get('/api/rooms/stats')

    expect(res.body.rooms.map(({ id }) => id)).toEqual(rooms.map(({ id }) => id))
    expect(res.body.rooms[0]).toEqual({
      id: rooms[0].id,
      name: 'Kitchen',
      floorId: rooms[0].floorId,
      last: {
        choreName: 'Vacuum',
        doneAt: expect.any(String),
        userId: owner.id,
        username: 'tester',
      },
    })
    expect(res.body.rooms[1].last).toMatchObject({
      choreName: 'Clean the toilet',
      userId: member.id,
      username: 'Mia',
    })
    expect(res.body.rooms[3].last).toBeNull()
  })

  test('one room: its chores with who did them, in the period', async () => {
    const { owner, rooms } = await newHome()
    const member = await newMemberOf(owner, 'Mia')
    const bathroom = rooms[2]
    const vacuum = await createChore(owner, VACUUM)
    const toilet = await createChore(owner, TOILET)
    await logChore(owner, vacuum)
    await logChore(owner, vacuum, { roomIds: [rooms[0].id] })
    await logChore(owner, toilet)
    await logChore(member, toilet, { quantity: 2 })
    await logLongAgo(member, vacuum, { doneAt: '2020-03-10T10:00:00Z' })

    const today = await as(owner).get(`/api/rooms/${bathroom.id}/stats?period=day`)
    const all = await as(owner).get(`/api/rooms/${bathroom.id}/stats?period=all`)

    expect(today.status).toBe(200)
    expect(today.body).toMatchObject({
      room: {
        id: bathroom.id,
        name: 'Bathroom',
        kind: 'bathroom',
        inWholeHome: true,
        floorName: null,
        isActive: true,
      },
      period: 'day',
      timeZone: 'Europe/Oslo',
      times: 4,
    })
    expect(today.body.chores).toEqual([
      {
        ...IN_NO_ROOM,
        id: toilet.id,
        name: 'Clean the toilet',
        roomScope: 'kind',
        roomKind: 'bathroom',
        times: 3,
        lastLoggedAt: expect.any(String),
        people: [
          { id: owner.id, times: 1 },
          { id: member.id, times: 2 },
        ],
      },
      {
        ...IN_NO_ROOM,
        id: vacuum.id,
        name: 'Vacuum',
        roomScope: 'home',
        times: 1,
        lastLoggedAt: expect.any(String),
        people: [{ id: owner.id, times: 1 }],
      },
    ])
    expect(today.body.people.map(({ username, times }) => [username, times])).toEqual([
      ['tester', 2],
      ['Mia', 2],
    ])
    expect(today.body.days).toHaveLength(10)
    expect(today.body.days.at(-1).people).toHaveLength(2)
    expect(all.body.times).toBe(5)
  })

  test('the page of a balcony says that it is not in the whole home', async () => {
    const { owner, rooms } = await newHome()

    const page = await as(owner).get(`/api/rooms/${rooms[4].id}/stats`)

    expect(page.body.room).toMatchObject({ name: 'Balcony', inWholeHome: false })
  })

  test('a removed room still has its page, but is not in the list', async () => {
    const { owner, rooms } = await newHome()
    await logChore(owner, await createChore(owner, VACUUM))
    await save(owner, { rooms: rooms.slice(1) })

    const page = await as(owner).get(`/api/rooms/${rooms[0].id}/stats?period=all`)
    const list = (await as(owner).get('/api/rooms/stats')).body.rooms

    expect(page.body).toMatchObject({ room: { isActive: false }, times: 1 })
    expect(list.map(({ id }) => id)).not.toContain(rooms[0].id)
  })

  test('refuses a wrong period and a room that is not there', async () => {
    const { owner, rooms } = await newHome()

    const wrong = await as(owner).get(`/api/rooms/${rooms[0].id}/stats?period=decade`)
    expect(wrong.status).toBe(400)
    expect((await as(owner).get('/api/rooms/2147483647/stats')).status).toBe(404)
  })
})

describe('what goes with a household', () => {
  test('the last one out takes the rooms along', async () => {
    const { owner } = await newHome({ floors: TWO_FLOORS })
    await logChore(owner, await createChore(owner, VACUUM))
    const { householdId } = owner
    const roomIds = (await Room.findAll({ where: { householdId } })).map(({ id }) => id)
    expect(await LogRoom.count({ where: { roomId: roomIds } })).toBe(4)

    const res = await as(owner).post('/api/household/leave').send({ deletesHousehold: true })

    expect(res.status).toBe(200)
    for (const model of [Household, Floor, Room, Chore]) {
      const where = model === Household ? { id: householdId } : { householdId }
      expect(await model.count({ where })).toBe(0)
    }
    expect(await LogRoom.count({ where: { roomId: roomIds } })).toBe(0)
  })

  test('the logs of someone who was removed keep their rooms, and a removed log takes its own', async () => {
    const { owner } = await newHome()
    const member = await newMemberOf(owner)
    const vacuum = await createChore(owner, VACUUM)
    await logChore(member, vacuum)
    const mine = (await logChore(owner, vacuum)).body.log

    await as(owner).delete(`/api/household/members/${member.id}`)
    await as(owner).delete(`/api/logs/${mine.id}`)

    const logs = (await as(owner).get('/api/logs/page')).body.logs
    expect(logs.map(({ rooms }) => rooms.length)).toEqual([4])
    expect(await LogRoom.count({ where: { logId: mine.id } })).toBe(0)
  })
})
