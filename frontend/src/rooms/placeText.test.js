import { describe, expect, it } from 'vitest'
import { flatHome, houseWithFloors } from '../test/homes'
import { ALL_NAMES, fullRoomName, onlyRoomText, placeOfLog, roomLabel } from './placeText'

const { floors, rooms } = houseWithFloors
const ofLog = (home, ...ids) =>
  ids.map((id) => {
    const room = home.rooms.find((one) => one.id === id)
    const floorName = home.floors.find((floor) => floor.id === room.floorId)?.name ?? null
    return { id, name: room.name, floorName }
  })

const vacuum = { roomScope: 'home' }
const toilet = { roomScope: 'kind', roomKind: 'bathroom' }
const placeOf = (rooms, home, chore = vacuum) =>
  placeOfLog({ rooms, isWholeHome: false }, chore, home)

describe('where a chore was done', () => {
  it.each([
    ['the rooms of a floor', [5, 6, 7], 'Upstairs'],
    ['some rooms', [1, 3], 'Kitchen, Hallway'],
    ['one room, with its floor', [2], 'Downstairs living room'],
    ['a room that is there twice', [7], 'Upstairs bathroom'],
    ['both of them', [4, 7], 'Downstairs and upstairs bathroom'],
    ['one of them with another room', [1, 7], 'Kitchen, Upstairs bathroom'],
    ['many rooms', [1, 2, 3, 5, 6], 'Kitchen, Living room and 3 more'],
  ])('%s', (_, ids, words) => {
    expect(placeOf(ofLog(houseWithFloors, ...ids), houseWithFloors)).toBe(words)
  })

  it('names all rooms when it is asked for them', () => {
    const log = { rooms: ofLog(houseWithFloors, 1, 2, 3, 5, 6), isWholeHome: false }
    expect(placeOfLog(log, vacuum, houseWithFloors, ALL_NAMES)).toBe(
      'Kitchen, Living room, Hallway, Bedroom, Office',
    )
    const upstairs = { rooms: ofLog(houseWithFloors, 5, 6, 7), isWholeHome: false }
    expect(placeOfLog(upstairs, vacuum, houseWithFloors, ALL_NAMES)).toBe('Upstairs')
  })

  it('stays the whole home of its day when a room comes or goes', () => {
    const six = ofLog(houseWithFloors, 1, 2, 3, 4, 5, 6)
    expect(placeOfLog({ rooms: six, isWholeHome: true }, vacuum, houseWithFloors)).toBe(
      'Whole home',
    )
    // The office was left out that day, and is gone now.
    const without = { ...houseWithFloors, rooms: rooms.filter(({ id }) => id !== 6) }
    expect(placeOf(ofLog(houseWithFloors, 1, 2, 3, 4, 5, 7), without)).toBe(
      'Kitchen, Living room and 4 more',
    )
  })

  it('names three floors, and keeps the capital of a name of their own', () => {
    const on = (name, ...floorNames) =>
      floorNames.map((floorName, id) => ({ id: 90 + id, name, floorName }))
    expect(placeOf(on('Bathroom', 'Basement', 'Downstairs', 'Upstairs'), flatHome)).toBe(
      'Basement, downstairs and upstairs bathroom',
    )
    expect(placeOf(on("Nora's den", 'Downstairs', 'Upstairs'), flatHome)).toBe(
      "Downstairs and upstairs Nora's den",
    )
  })

  it('counts rooms with one name when their floors are gone', () => {
    const named = (...names) => names.map((name, id) => ({ id: 90 + id, name, floorName: null }))
    expect(placeOf(named('Bathroom', 'Bathroom'), flatHome)).toBe('2 bathrooms')
    expect(placeOf(named('Spa', 'Spa'), flatHome)).toBe('Spa (2 rooms)')
    expect(placeOf(named('Kitchen', 'Balcony', 'Balcony'), flatHome)).toBe('Kitchen, 2 balconies')
    expect(placeOf(named('Bathroom', 'Bathroom', 'Attic', 'Office', 'Spa'), flatHome)).toBe(
      '2 bathrooms, Attic and 2 more',
    )
  })

  it('works when only one of the two still has its floor', () => {
    const [downstairs] = ofLog(houseWithFloors, 4)
    const old = { id: 99, name: 'Bathroom', floorName: null }
    expect(placeOf([downstairs, old], houseWithFloors)).toBe('Downstairs bathroom, Bathroom')
  })

  it('says nothing for a log with no rooms', () => {
    expect(placeOf([], houseWithFloors)).toBe('')
    expect(placeOf(undefined, houseWithFloors)).toBe('')
  })

  it('names the only room of its kind on a chore that can be done in more rooms', () => {
    expect(placeOf(ofLog(flatHome, 1), flatHome)).toBe('Kitchen')
  })

  it('leaves out a room that the chore says: the only one of its kind, or its own', () => {
    expect(placeOf(ofLog(flatHome, 2), flatHome, toilet)).toBe('')
    const water = { roomScope: 'room', roomId: 3 }
    expect(placeOf(ofLog(flatHome, 3), flatHome, water)).toBe('')
  })

  it('names a room that the chore is not done in any more', () => {
    const attic = { id: 99, name: 'Attic', floorName: null }
    expect(placeOf([attic], houseWithFloors, toilet)).toBe('Attic')
    expect(placeOf([attic], flatHome, { roomScope: 'room', roomId: 3 })).toBe('Attic')
  })
})

it("names the bedroom of a log when the home has a kids' room too", () => {
  const kids = { ...rooms[4], id: 8, name: "Kids' room", kind: 'kids-room' }
  const home = { ...houseWithFloors, rooms: [...rooms, kids] }
  const sheets = { roomScope: 'kind', roomKind: 'bedroom' }
  expect(placeOf(ofLog(home, 5), houseWithFloors, sheets)).toBe('')
  expect(placeOf(ofLog(home, 5), home, sheets)).toBe('Upstairs bedroom')
  expect(placeOf(ofLog(home, 8), home, sheets)).toBe("Upstairs kids' room")
})

describe('the buttons for the rooms of one kind', () => {
  it('have the floor when the names are the same', () => {
    const bathrooms = rooms.filter((room) => room.kind === 'bathroom')
    expect(bathrooms.map((room) => roomLabel(room, bathrooms, houseWithFloors))).toEqual(
      floors.map((floor) => floor.name),
    )
  })

  it('have the floor and the name when the names differ, on more than one floor', () => {
    const second = { ...rooms[3], id: 8, name: 'Bathroom 2' }
    const bathrooms = [rooms[3], second, rooms[6]]
    expect(bathrooms.map((room) => roomLabel(room, bathrooms, houseWithFloors))).toEqual([
      'Downstairs bathroom',
      'Downstairs bathroom 2',
      'Upstairs bathroom',
    ])
  })

  it('have only the names when all of them are on one floor', () => {
    const guest = { ...rooms[3], id: 8, name: 'Guest toilet' }
    const labels = [rooms[3], guest].map((room) =>
      roomLabel(room, [rooms[3], guest], houseWithFloors),
    )
    expect(labels).toEqual(['Bathroom', 'Guest toilet'])
  })
})

describe('the name of a room with its floor', () => {
  it.each([
    ['Bathroom', 'Upstairs bathroom'],
    ['Bathroom 2', 'Upstairs bathroom 2'],
    ["Kids' room 2", "Upstairs kids' room 2"],
    ['Guest toilet', 'Guest toilet'],
    ['Guest bathroom', 'Guest bathroom'],
    ["Nora's office", "Nora's office"],
    ['Garden', 'Garden'],
  ])('is only there for a name of the app, or one that is there twice: %s', (name, words) => {
    const room = { ...rooms[6], name }
    const home = { ...houseWithFloors, rooms: [...rooms.slice(0, 6), room] }
    expect(fullRoomName(room, home)).toBe(words)
    expect(placeOf(ofLog(home, 7), home)).toBe(words)
  })

  it('tells two rooms with one name of their own apart', () => {
    const dens = [4, 7].map((id) => ({ ...rooms[id - 1], name: 'Guest toilet' }))
    const home = { ...houseWithFloors, rooms: [...rooms.slice(0, 3), ...dens] }
    expect(dens.map((room) => fullRoomName(room, home))).toEqual([
      'Downstairs Guest toilet',
      'Upstairs Guest toilet',
    ])
    expect(placeOf(ofLog(home, 7), home)).toBe('Upstairs Guest toilet')
    expect(placeOf(ofLog(home, 4, 7), home)).toBe('Downstairs and upstairs Guest toilet')
  })
})

describe('the choice of one room next to "Any bathroom"', () => {
  it.each([
    ['Bathroom', 'Only the upstairs bathroom'],
    ['Bathroom 2', 'Only the upstairs bathroom 2'],
    ['Guest toilet', 'Only the guest toilet'],
    ['Nora’s bathroom', 'Only Nora’s bathroom'],
  ])('%s', (name, words) => {
    const room = { ...rooms[6], name }
    const home = { ...houseWithFloors, rooms: [...rooms.slice(0, 6), room] }
    expect(onlyRoomText(room, home)).toBe(words)
  })
})
