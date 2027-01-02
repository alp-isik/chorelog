// The body of a save for each change to the rooms and the floors of a home.

import { describe, expect, it } from 'vitest'
import { flatHome, houseWithFloors } from '../test/homes'
import {
  addNewFloor,
  addRoom,
  changeRoom,
  floorThatGoes,
  roomsForNewFloor,
  roomsToAdd,
  takeOutFloor,
  takeOutRoom,
} from './homeChange'

const names = (rooms) => rooms.map(({ name }) => name)
const namesByFloor = ({ floors }) =>
  Object.fromEntries(floors.map(({ name, rooms }) => [name, names(rooms)]))
const roomOf = (home, id) => home.rooms.find((room) => room.id === id)
const kitchen = { id: 1, name: 'Kitchen', kind: 'kitchen' }
const bathroom = { id: 2, name: 'Bathroom', kind: 'bathroom' }
const balcony = { id: 3, name: 'Balcony', kind: 'balcony' }

describe('a new room', () => {
  it('stands where its kind does, and a name of its own at the end', () => {
    expect(addRoom(flatHome, null, { name: 'Bedroom', kind: 'bedroom' })).toEqual({
      rooms: [kitchen, { name: 'Bedroom', kind: 'bedroom' }, bathroom, balcony],
    })
    expect(addRoom(flatHome, null, { name: 'Porch', picture: 'outdoors' })).toEqual({
      rooms: [kitchen, bathroom, balcony, { name: 'Porch', kind: null, picture: 'outdoors' }],
    })
  })

  it('gets its kind from the name', () => {
    expect(addRoom({ floors: [], rooms: [] }, null, { name: 'Guest toilet' })).toEqual({
      rooms: [{ name: 'Guest toilet', kind: 'bathroom' }],
    })
  })

  it('comes to its floor only', () => {
    const body = addRoom(houseWithFloors, 2, { name: 'Balcony', kind: 'balcony' })
    expect(namesByFloor(body)).toEqual({
      Downstairs: ['Kitchen', 'Living room', 'Hallway', 'Bathroom'],
      Upstairs: ['Bedroom', 'Office', 'Bathroom', 'Balcony'],
    })
    expect(body.floors.map(({ id }) => id)).toEqual([1, 2])
  })

  it('is on offer when the floor has none, and as another one for what homes have twice', () => {
    const labels = roomsToAdd(houseWithFloors, 2).map(({ label }) => label)
    expect(labels).toEqual([
      'Kitchen',
      'Living room',
      'Another bedroom',
      'Another bathroom',
      'Hallway',
      "Kids' room",
      'Laundry room',
      'Balcony',
    ])
    expect(roomsToAdd(flatHome, null)).toContainEqual({
      label: 'Another bathroom',
      name: 'Bathroom 2',
      kind: 'bathroom',
    })
    expect(names(roomsToAdd(flatHome, null))).toContain('Basement')
  })
})

describe('a changed room', () => {
  it('keeps its id, its place and its kind, and leaves the others alone', () => {
    expect(changeRoom(flatHome, roomOf(flatHome, 2), { name: 'Spa' })).toEqual({
      rooms: [kitchen, { ...bathroom, name: 'Spa' }, balcony],
    })
  })

  it('gets another kind when the new name says one', () => {
    const { rooms } = changeRoom(flatHome, roomOf(flatHome, 2), { name: 'Laundry room' })
    expect(rooms[1]).toEqual({ id: 2, name: 'Laundry room', kind: 'laundry-room' })
  })

  it('sends a picture only when it changed, also back to the one by the name', () => {
    const room = { ...roomOf(flatHome, 2), picture: 'trash' }
    expect(changeRoom(flatHome, room, { name: 'Spa' }).rooms[1]).not.toHaveProperty('picture')
    expect(changeRoom(flatHome, room, { picture: null }).rooms[1]).toEqual({
      ...bathroom,
      picture: null,
    })
  })

  it('moves to another floor with its id', () => {
    const body = changeRoom(houseWithFloors, roomOf(houseWithFloors, 6), { floorId: 1 })
    expect(body.floors[0].rooms.at(-1)).toEqual({ id: 6, name: 'Office', kind: 'office' })
    expect(names(body.floors[1].rooms)).toEqual(['Bedroom', 'Bathroom'])
  })

  it('stays where it is when the picked floor is gone', () => {
    const office = roomOf(houseWithFloors, 6)
    expect(changeRoom(houseWithFloors, office, { floorId: 99 })).toEqual(
      changeRoom(houseWithFloors, office, {}),
    )
    expect(changeRoom(flatHome, roomOf(flatHome, 2), { floorId: 99 })).toEqual({
      rooms: [kitchen, bathroom, balcony],
    })
  })

  it('leaves out no other room, also not one that has no floor', () => {
    const shed = { id: 8, name: 'Shed', kind: null, floorId: null }
    const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, shed] }
    const body = changeRoom(home, roomOf(home, 6), { name: 'Study' })
    expect(namesByFloor(body)).toEqual({
      Downstairs: ['Kitchen', 'Living room', 'Hallway', 'Bathroom', 'Shed'],
      Upstairs: ['Bedroom', 'Study', 'Bathroom'],
    })
  })
})

describe('what goes', () => {
  const small = {
    floors: houseWithFloors.floors,
    rooms: houseWithFloors.rooms.filter(({ id }) => [1, 5].includes(id)),
  }

  it('is one room, also the last one of the home', () => {
    expect(takeOutRoom(flatHome, roomOf(flatHome, 2))).toEqual({ rooms: [kitchen, balcony] })
    expect(takeOutRoom({ floors: [], rooms: [kitchen] }, kitchen)).toEqual({ rooms: [] })
  })

  it('is the floor too with its last room, and then the home has no floors any more', () => {
    const bedroom = roomOf(small, 5)
    expect(floorThatGoes(small, bedroom)).toMatchObject({ name: 'Upstairs' })
    expect(floorThatGoes(houseWithFloors, bedroom)).toBeNull()
    expect(floorThatGoes({ floors: [], rooms: [roomOf(flatHome, 1)] }, kitchen)).toBeNull()
    expect(takeOutRoom(small, bedroom)).toEqual({ rooms: [kitchen] })
  })

  it('is a floor with its rooms', () => {
    const { rooms } = takeOutFloor(houseWithFloors, houseWithFloors.floors[0])
    expect(names(rooms)).toEqual(['Bedroom', 'Office', 'Bathroom'])
  })
})

describe('a new floor', () => {
  it('makes the rooms that are there the first floor, and the picked ones move', () => {
    const rooms = roomsForNewFloor(flatHome).filter(({ name }) =>
      ['Bathroom', 'Bedroom'].includes(name),
    )
    expect(addNewFloor(flatHome, { first: 'Downstairs', name: 'Upstairs', rooms })).toEqual({
      floors: [
        { name: 'Downstairs', rooms: [kitchen, balcony] },
        { name: 'Upstairs', rooms: [bathroom, { name: 'Bedroom', kind: 'bedroom' }] },
      ],
    })
  })

  it('has only new rooms in a home that has floors', () => {
    const rooms = roomsForNewFloor(houseWithFloors)
    expect(rooms.some(({ id }) => id)).toBe(false)
    const body = addNewFloor(houseWithFloors, { first: null, name: 'Attic', rooms: [rooms[0]] })
    expect(names(body.floors)).toEqual(['Downstairs', 'Upstairs', 'Attic'])
    expect(body.floors[2].rooms).toEqual([{ name: 'Kitchen', kind: 'kitchen' }])
  })
})
