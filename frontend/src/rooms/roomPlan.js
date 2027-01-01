// The rooms on the page "Which rooms do you have?", while the person picks them: a list of floors.
// Only one floor in it: a home with no floors, and its name never shows.
//
// A floor: { key, id, name, typedName, rooms, isOpen, typed }. typedName: the text in the field of
// "Rename floor", or null while that is closed. rooms has every button of the floor, also the
// ones that are not picked: { id, name, kind, isPicked }. typed: the text in the field of
// "Your own", or null while that is closed. id is only there for what is saved.

import { isSameLabel } from '../chores/optionNames'
import { isInWholeHome, kindOfName, ROOM_KINDS } from './roomKinds'

export const MAX_FLOORS = 5
export const MAX_ROOMS = 40
const FLOOR_NAMES = ['Downstairs', 'Upstairs', 'Basement', 'Attic', 'Top floor']

// "Balcony and Basement".
export const listOf = (names) => new Intl.ListFormat('en').format(names)

let lastKey = 0

function newFloor(floor) {
  lastKey += 1
  return {
    key: lastKey,
    name: '',
    typedName: null,
    isOpen: false,
    typed: null,
    ...floor,
  }
}

// The kinds of ROOM_KINDS to offer. In a home with floors, a basement is a floor.
export function kindsFor(hasFloors) {
  return ROOM_KINDS.filter(({ kind }) => !hasFloors || kind !== 'basement')
}

// The buttons of a floor with none picked.
function emptyRooms(hasFloors) {
  return kindsFor(hasFloors).map(({ kind, name }) => ({ name, kind, isPicked: false }))
}

// The picked rooms that "Whole home" leaves out: nobody vacuums them with the rest.
export function notInWholeHome(floor) {
  return pickedRooms(floor).filter((room) => !isInWholeHome(room))
}

export function pickedRooms(floor) {
  return floor.rooms.filter((room) => room.isPicked)
}

export function findRoom(floor, name) {
  return floor.rooms.find((room) => isSameLabel(room.name, name))
}

// Picks the button with the name of this room, or adds one at the end.
function withRoom(floor, room) {
  const same = findRoom(floor, room.name)
  if (!same) {
    return { ...floor, rooms: [...floor.rooms, { ...room, isPicked: true }] }
  }
  const picked = { ...same, id: same.id ?? room.id, isPicked: true }
  return { ...floor, rooms: floor.rooms.map((other) => (other === same ? picked : other)) }
}

// ---- The start of the page ----

export function usualFloors() {
  const usual = ROOM_KINDS.filter((room) => room.isUsual)
  return [usual.reduce(withRoom, newFloor({ rooms: emptyRooms(false) }))]
}

// saved: the answer of GET /rooms.
export function savedFloors({ floors, rooms }) {
  const hasFloors = floors.length > 1
  if (!hasFloors) {
    return [rooms.reduce(withRoom, newFloor({ rooms: emptyRooms(false) }))]
  }
  return floors.map(({ id, name }, index) =>
    rooms
      .filter((room) => room.floorId === id)
      .reduce(withRoom, newFloor({ id, name, rooms: emptyRooms(true), isOpen: index === 0 })),
  )
}

// ---- What a tap changes ----

export function toggleRoom(floor, name) {
  return {
    ...floor,
    rooms: floor.rooms.map((room) =>
      room.name === name ? { ...room, isPicked: !room.isPicked } : room,
    ),
  }
}

export function addOwnRoom(floor, typed) {
  const name = typed.trim()
  if (!name) {
    return floor
  }
  return withRoom(floor, { name, kind: kindOfName(name) })
}

// What is wrong with the new name of a floor, or null. floors: all of them.
export function floorNameProblem(floor, floors) {
  if (floor.typedName === null) {
    return null
  }
  const name = floor.typedName.trim()
  if (!name) {
    return `Type the new name of ${floor.name}.`
  }
  const others = floors.filter((other) => other.key !== floor.key)
  return takenFloorProblem(
    name,
    others.flatMap((other) => [other.name, other.typedName ?? '']),
  )
}

export function takenFloorProblem(name, otherNames) {
  const isTaken = otherNames.some((other) => isSameLabel(other, name))
  return isTaken ? `Another floor is called ${name}.` : null
}

// Gives the floor the name in its field, if there is one.
export function renameFloor(floor) {
  return { ...floor, name: floor.typedName?.trim() || floor.name, typedName: null }
}

// "Bathroom 2", or the next free number. names: those that are there.
export function numberedName(name, names) {
  let number = 2
  while (names.some((other) => isSameLabel(other, `${name} ${number}`))) {
    number += 1
  }
  return `${name} ${number}`
}

export function addAnother(floor, { kind, name }) {
  const names = pickedRooms(floor).map((room) => room.name)
  return withRoom(floor, { name: numberedName(name, names), kind })
}

export function splitIntoFloors([home]) {
  const rooms = home.rooms.filter((room) => room.kind !== 'basement' || room.isPicked)
  return [
    { ...home, name: FLOOR_NAMES[0], rooms, isOpen: true },
    newFloor({ name: FLOOR_NAMES[1], rooms: emptyRooms(true) }),
  ]
}

// All rooms in one home without floors. The same name twice becomes one room.
export function joinFloors(floors) {
  return [floors.flatMap(pickedRooms).reduce(withRoom, newFloor({ rooms: emptyRooms(false) }))]
}

// The first usual name that no floor has. names: those that are there.
export function freeFloorName(names) {
  return FLOOR_NAMES.find((name) => !names.some((other) => isSameLabel(other, name)))
}

export function addFloor(floors) {
  const name = freeFloorName(floors.map((floor) => floor.name))
  return [...floors, newFloor({ name, rooms: emptyRooms(true), isOpen: true })]
}

// With one floor left, the home has no floors any more.
export function removeFloor(floors, floor) {
  const left = floors.filter((other) => other !== floor)
  return left.length === 1 ? joinFloors(left) : left
}

// The names that two floors have, for the question before they become one.
export function doubleNames(floors) {
  const names = floors.flatMap(pickedRooms).map((room) => room.name)
  const isDouble = (name, index) => names.findIndex((other) => isSameLabel(other, name)) < index
  return [...new Set(names.filter(isDouble))]
}

// ---- The save ----

// The body of PUT /rooms. A name that still stands in a field counts too. A room
// that moved to another floor, or was taken out and picked again, keeps its id, and so its logs.
export function roomsToSave(floors, saved) {
  const full = floors.map((floor) => addOwnRoom(renameFloor(floor), floor.typed ?? ''))
  const usedIds = new Set(full.flatMap(pickedRooms).map((room) => room.id))
  const free = (saved?.rooms ?? []).filter((room) => !usedIds.has(room.id))

  function toSave({ id, name, kind }) {
    const old = id
      ? null
      : free.find(
          (room) => room.kind === kind && isSameLabel(room.name, name) && !usedIds.has(room.id),
        )
    usedIds.add(old?.id)
    return { id: id ?? old?.id, name, kind }
  }

  const lists = full.map((floor) => pickedRooms(floor).map(toSave))
  if (floors.length === 1) {
    return { rooms: lists[0] }
  }
  return { floors: full.map(({ id, name }, index) => ({ id, name, rooms: lists[index] })) }
}

function roomsIn(body) {
  return body.rooms ?? body.floors.flatMap((floor) => floor.rooms)
}

// What is wrong with this body, for the line over "Save rooms", or null.
export function roomsProblem(body, saved) {
  const count = roomsIn(body).length
  if (count === 0 && !saved?.rooms.length) {
    return 'Tap at least one room.'
  }
  if (count > MAX_ROOMS) {
    return `A home can have up to ${MAX_ROOMS} rooms. This one has ${count}.`
  }
  const empty = body.floors?.find((floor) => floor.rooms.length === 0)
  if (empty) {
    return `${empty.name} has no rooms. Tap its rooms, or remove the floor.`
  }
  return null
}

// The saved rooms that are not in this body, as names: "Bathroom (Upstairs)" in a home with floors.
export function takenOutNames(body, saved) {
  if (!saved) {
    return []
  }
  const ids = roomsIn(body).map((room) => room.id)
  return saved.rooms
    .filter((room) => !ids.includes(room.id))
    .map((room) => {
      const floor = saved.floors.find(({ id }) => id === room.floorId)
      return floor ? `${room.name} (${floor.name})` : room.name
    })
}
