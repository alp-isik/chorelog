// Where a chore stands: in a search and edit mode in one group, in all chores under its floor and room.

import { describe, expect, it } from 'vitest'
import { flatHome, houseWithFloors } from '../test/homes'
import { choresByFloor, editByFloor, withEmptyCategories, groupsOfHome } from './choreGroups'

const hobby = { id: 8, name: 'Hobby room', kind: null, floorId: 2, inWholeHome: true }
const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, hobby] }
const upstairsBathroom = home.rooms.findLast(({ kind }) => kind === 'bathroom')

const garden = { id: 1, name: 'Garden' }
const laundry = { id: 2, name: 'Laundry' }
const pets = { id: 3, name: 'Pets' }
const none = { roomScope: 'none', roomKind: null, roomId: null, category: null }
const allChores = [
  { ...none, id: 10, name: 'Fix something' },
  { ...none, id: 11, name: 'Mow', category: garden },
  { ...none, id: 12, name: 'Fold', category: laundry },
  { ...none, id: 13, name: 'Sort the paint', roomScope: 'room', roomId: hobby.id },
  { ...none, id: 14, name: 'Fix the tap', roomScope: 'room', roomId: upstairsBathroom.id },
  { ...none, id: 15, name: 'Clean the toilet', roomScope: 'kind', roomKind: 'bathroom' },
  { ...none, id: 16, name: 'Vacuum', roomScope: 'home' },
  // Its room is gone.
  { ...none, id: 17, name: 'Iron', roomScope: 'room', roomId: 99, category: laundry },
]
const shown = (groups) =>
  groups.map(({ name, chores }) => [name, chores.map((chore) => chore.name)])

const PLACED = [
  ['Whole home', ['Vacuum']],
  ['Bathroom', ['Clean the toilet']],
  ['Upstairs bathroom', ['Fix the tap']],
  ['Hobby room', ['Sort the paint']],
  ['Laundry', ['Fold', 'Iron']],
]

// The home with a picked picture for the rooms that this says.
const withPictures = (isPicked) => ({
  ...home,
  rooms: home.rooms.map((room) => (isPicked(room) ? { ...room, picture: 'gym' } : room)),
})
const pictures = (groups) => groups.map(({ name, picture }) => [name, picture ?? null])

describe('the group of a chore', () => {
  it('has the picture of its room, but "any bathroom" of two has the one by its name', () => {
    const groups = groupsOfHome(
      allChores,
      withPictures((room) => room === hobby || room === upstairsBathroom),
    )
    expect(pictures(groups).slice(0, 4)).toEqual([
      ['Whole home', 'cleaning'],
      ['Bathroom', null],
      ['Upstairs bathroom', 'gym'],
      ['Hobby room', 'gym'],
    ])
  })

  it('has the picture of the only room of its kind', () => {
    const rooms = flatHome.rooms.map((room) => ({ ...room, picture: 'pool' }))
    const [, bathroom] = groupsOfHome(allChores, { ...flatHome, rooms })
    expect(pictures([bathroom])).toEqual([['Bathroom', 'pool']])
  })

  it('is its place, and a chore of one bathroom of two stands under that one', () => {
    expect(shown(groupsOfHome(allChores, home))).toEqual([
      ...PLACED,
      ['Garden', ['Mow']],
      ['Other', ['Fix something']],
    ])
  })

  it('is Bathroom again for a chore of one bathroom when the other one is gone', () => {
    const rooms = home.rooms.filter((room) => room.kind !== 'bathroom' || room === upstairsBathroom)
    const names = groupsOfHome(allChores, { ...home, rooms }).map(({ name }) => name)
    expect(names).toContain('Bathroom')
    expect(names).not.toContain('Upstairs bathroom')
  })

  it('is not Laundry when all of its chores have a room', () => {
    const kinds = ['laundry-room', 'bedroom']
    const chores = kinds.map((roomKind, id) => {
      return { ...none, id, name: roomKind, roomScope: 'kind', roomKind, category: laundry }
    })
    const laundryRoom = { ...hobby, id: 9, name: 'Laundry room', kind: 'laundry-room' }
    expect(shown(groupsOfHome(chores, home))).toEqual([
      ['Bedroom', ['bedroom']],
      ['Laundry', ['laundry-room']],
    ])
    expect(shown(groupsOfHome(chores, { ...home, rooms: [...home.rooms, laundryRoom] }))).toEqual([
      ['Bedroom', ['bedroom']],
      ['Laundry room', ['laundry-room']],
    ])
  })

  it('is the same in edit mode for one with no room, with the empty categories too', () => {
    const { whole, floors, others } = editByFloor(allChores, [garden, laundry, pets], home)
    expect(shown([whole])).toEqual([['Whole home', ['Vacuum']]])
    expect(floors).toEqual(choresByFloor(allChores, home).floors)
    expect(shown(others)).toEqual([
      ['Laundry', ['Fold', 'Iron']],
      ['Pets', []],
      ['Garden', ['Mow']],
      ['Other', ['Fix something']],
    ])
  })

  it('has the whole home in edit mode also with no chore there', () => {
    const { whole } = editByFloor([], null, home)
    expect(whole).toMatchObject({ name: 'Whole home', chores: [], place: { roomScope: 'home' } })
  })

  it('is only its category in a home without rooms', () => {
    const noRooms = { ...flatHome, floors: [], rooms: [] }
    const names = (groups) => groups.map(({ name }) => name)
    expect(names(groupsOfHome(allChores, noRooms))).toEqual(['Garden', 'Laundry', 'Other'])
    expect(names(withEmptyCategories(allChores, [garden, laundry, pets]))).toEqual([
      'Garden',
      'Laundry',
      'Pets',
      'Other',
    ])
  })
})

describe("a chore of the bedroom in a home with a kids' room", () => {
  const kids = { id: 9, name: "Kids' room", kind: 'kids-room', floorId: null, inWholeHome: true }
  const bedroom = { ...kids, id: 10, name: 'Bedroom', kind: 'bedroom' }
  const sheets = { ...none, id: 1, name: 'Sheets', roomScope: 'kind', roomKind: 'bedroom' }
  const homeOf = (...rooms) => ({ floors: [], rooms })
  const rowsOf = (home) =>
    choresByFloor([sheets], home).floors[0].rooms.map(({ name, choreRows }) => [
      name,
      choreRows[0].rooms,
    ])

  it('stands under both, and once in a search', () => {
    const both = homeOf(bedroom, kids)
    expect(rowsOf(both)).toEqual([
      ['Bedroom', [bedroom]],
      ["Kids' room", [kids]],
    ])
    expect(shown(groupsOfHome([sheets], both))).toEqual([['Bedroom', ['Sheets']]])
  })

  it("stands under the kids' room when it is the only one", () => {
    expect(rowsOf(homeOf(kids))).toEqual([["Kids' room", null]])
    expect(shown(groupsOfHome([sheets], homeOf(kids)))).toEqual([["Kids' room", ['Sheets']]])
  })
})

describe('all chores by floor', () => {
  // [name, [chore, the rooms of one tap or null]]
  const rows = (groups) =>
    groups.map(({ name, choreRows }) => [
      name,
      choreRows.map(({ chore, rooms }) => [chore.name, rooms && rooms.map(({ id }) => id)]),
    ])
  const names = (list) => list.map(({ name }) => name)

  it('has each floor with all of its rooms: their own chores, and the ones of the whole home', () => {
    const { whole, floors, others } = choresByFloor(allChores, home)

    expect(rows(whole)).toEqual([['Whole home', [['Vacuum', null]]]])
    expect(names(floors)).toEqual(['Downstairs', 'Upstairs'])
    expect(rows(floors[0].rooms)).toEqual([
      ['Kitchen', []],
      ['Living room', []],
      ['Hallway', []],
      ['Bathroom', [['Clean the toilet', [4]]]],
    ])
    // Only the chore that stands under both bathrooms says for which one its tap is.
    expect(rows(floors[1].rooms)).toEqual([
      ['Bedroom', []],
      ['Office', []],
      [
        'Bathroom',
        [
          ['Fix the tap', null],
          ['Clean the toilet', [7]],
        ],
      ],
      ['Hobby room', [['Sort the paint', null]]],
    ])
    const [kitchen] = floors[0].rooms
    expect(kitchen.inEveryRoom.map(({ chore, rooms }) => [chore.name, rooms[0].id])).toEqual([
      ['Vacuum', 1],
    ])
    expect(names(others)).toEqual(['Laundry', 'Garden', 'Other'])
  })

  it('has nothing of the whole home in a garden', () => {
    const outside = { id: 20, name: 'Garden', kind: null, floorId: null, inWholeHome: false }
    const { floors } = choresByFloor(allChores, { floors: [], rooms: [outside] })
    expect(floors[0].rooms).toEqual([{ id: 20, name: 'Garden', choreRows: [], inEveryRoom: [] }])
  })

  it('has the picked picture of each room', () => {
    const { floors } = choresByFloor(
      allChores,
      withPictures((room) => room === upstairsBathroom),
    )
    // The bathroom of the other floor keeps the one by its name.
    const picked = floors.map(({ name, rooms }) => [
      name,
      pictures(rooms).filter(([, picture]) => picture),
    ])
    expect(picked).toEqual([
      ['Downstairs', []],
      ['Upstairs', [['Bathroom', 'gym']]],
    ])
  })

  it('has no name of a floor in a home with one', () => {
    const { floors } = choresByFloor(allChores, flatHome)
    expect(floors).toHaveLength(1)
    expect(floors[0].name).toBe(null)
    expect(rows(floors[0].rooms)).toEqual([
      ['Kitchen', []],
      ['Bathroom', [['Clean the toilet', null]]],
      ['Balcony', []],
    ])
  })

  it('loses no chore when a room stands on no floor', () => {
    const rooms = home.rooms.map((room) => (room === hobby ? { ...room, floorId: null } : room))
    const { floors } = choresByFloor(allChores, { ...home, rooms })
    expect(names(floors)).toEqual(['Downstairs', 'Upstairs', 'Other rooms'])
    expect(rows(floors[2].rooms)).toEqual([['Hobby room', [['Sort the paint', null]]]])
  })
})
