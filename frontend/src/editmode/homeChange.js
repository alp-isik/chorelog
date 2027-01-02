// One change to the rooms or the floors, as the body of PUT /rooms, which takes the whole set at once.
// home: the answer of GET /rooms. A room that is not changed goes without its picture: the API then
// leaves that as it is.
//
// The API takes out every room that is not in the body. So only takeOutRoom and takeOutFloor leave one
// out. A floor with no room left goes too, and with one floor left the home has no floors any more.

import { isSameLabel } from '../chores/optionNames'
import { kindOfName, ROOM_KINDS } from '../rooms/roomKinds'
import { freeFloorName, kindsFor, numberedName } from '../rooms/roomPlan'

const toSend = ({ id, name, kind }) => ({ id, name, kind })

// The floors with their rooms. A home with one floor has one with no id and no name.
function floorsOf({ floors, rooms }) {
  if (floors.length < 2) {
    return [{ rooms: rooms.map(toSend) }]
  }
  const onFloors = { rooms: rooms.map((room) => withKnownFloor(room, floors)) }
  return floors.map(({ id, name }) => ({ id, name, rooms: roomsOn(onFloors, id).map(toSend) }))
}

// In one answer, a room can have no floor (floorsWithRooms in rooms/choreGroups.js). It goes to the first
// one: the API would take out a room that is not in the body.
function withKnownFloor(room, floors) {
  return { ...room, floorId: floorOrNow(floors, room.floorId, floors[0].id) }
}

// The id of the picked floor, or nowId when nothing is picked or another admin took that floor out.
export function floorOrNow(floors, pickedId, nowId) {
  return floors.some(({ id }) => id === pickedId) ? pickedId : nowId
}

function toBody(floors) {
  const left = floors.filter((floor) => floor.rooms.length > 0)
  return left.length > 1 ? { floors: left } : { rooms: left[0]?.rooms ?? [] }
}

const isFloor = (floor, floorId) => (floor.id ?? null) === floorId

// floorId: null in a home with one floor.
export function roomsOn(home, floorId) {
  return home.rooms.filter((room) => room.floorId === floorId)
}

// The place of a kind in the list of the rooms. A name of their own stands after all of them.
function rankOf({ kind }) {
  const index = ROOM_KINDS.findIndex((known) => known.kind === kind)
  return index === -1 ? ROOM_KINDS.length : index
}

function withRoom(floor, room) {
  const after = floor.rooms.findIndex((other) => rankOf(other) > rankOf(room))
  const place = after === -1 ? floor.rooms.length : after
  return { ...floor, rooms: floor.rooms.toSpliced(place, 0, room) }
}

const withoutRoom = (floor, id) => ({
  ...floor,
  rooms: floor.rooms.filter((room) => room.id !== id),
})

// ---- Rooms ----

// room: { name, kind, picture }. A kind that is left out comes from the name.
export function addRoom(home, floorId, { name, kind = kindOfName(name), picture = null }) {
  const room = picture ? { name, kind, picture } : { name, kind }
  return toBody(
    floorsOf(home).map((floor) => (isFloor(floor, floorId) ? withRoom(floor, room) : floor)),
  )
}

// A bathroom stays a bathroom, also as "Spa", but a new name can say another kind. changes: { name,
// picture, floorId }, each one only when it changed.
export function changeRoom(home, room, changes) {
  const { floorId: pickedId, ...fields } = changes
  const floorId = floorOrNow(home.floors, pickedId, room.floorId)
  const kind = (changes.name && kindOfName(changes.name)) ?? room.kind
  const changed = { ...toSend(room), ...fields, kind }
  if (floorId === room.floorId) {
    return toBody(
      floorsOf(home).map((floor) => ({
        ...floor,
        rooms: floor.rooms.map((other) => (other.id === room.id ? changed : other)),
      })),
    )
  }
  return toBody(
    floorsOf(home).map((floor) =>
      isFloor(floor, floorId) ? withRoom(floor, changed) : withoutRoom(floor, room.id),
    ),
  )
}

export function takeOutRoom(home, room) {
  return toBody(floorsOf(home).map((floor) => withoutRoom(floor, room.id)))
}

// The floor that goes when this room leaves it, or null.
export function floorThatGoes(home, room) {
  const isLast = roomsOn(home, room.floorId).length === 1
  return (isLast && home.floors.find((floor) => floor.id === room.floorId)) || null
}

// The rooms to add to a floor with one tap: { label, name, kind }. The kinds that it has not got yet,
// and "Another bedroom" for what many homes have twice.
export function roomsToAdd(home, floorId) {
  const rooms = roomsOn(home, floorId)
  const names = rooms.map((room) => room.name)
  return kindsFor(home.floors.length > 1).flatMap(({ kind, name, canRepeat }) => {
    const hasName = names.some((other) => isSameLabel(other, name))
    if (!hasName && (canRepeat || !rooms.some((room) => room.kind === kind))) {
      return { label: name, name, kind }
    }
    return canRepeat
      ? { label: `Another ${name.toLowerCase()}`, name: numberedName(name, names), kind }
      : []
  })
}

// ---- Floors ----

// The names that a new floor starts with: { first, name }. first: the one for the floor of the rooms
// that are there, in a home that had no floors.
export function newFloorNames(home) {
  if (home.floors.length > 1) {
    return { first: null, name: freeFloorName(home.floors.map((floor) => floor.name)) }
  }
  const first = freeFloorName([])
  return { first, name: freeFloorName([first]) }
}

// The rooms to pick for a new floor: { id, name, kind }. In a home that had no floors, its rooms are
// there too, with their id: they move.
export function roomsForNewFloor(home) {
  const own = home.floors.length > 1 ? [] : home.rooms.map(toSend)
  const isFree = ({ name }) => !own.some((room) => isSameLabel(room.name, name))
  return [
    ...own,
    ...kindsFor(true)
      .filter(isFree)
      .map(({ name, kind }) => ({ name, kind })),
  ]
}

// first: see newFloorNames. rooms: the picked ones of roomsForNewFloor.
export function addNewFloor(home, { first, name, rooms }) {
  const isPicked = ({ id }) => rooms.some((room) => room.id === id)
  const floors = floorsOf(home).map((floor) => ({
    ...floor,
    name: floor.name ?? first,
    rooms: floor.rooms.filter((room) => !isPicked(room)),
  }))
  return toBody([...floors, { name, rooms }])
}

export function renameFloor(home, floor, name) {
  return toBody(floorsOf(home).map((one) => (one.id === floor.id ? { ...one, name } : one)))
}

export function takeOutFloor(home, floor) {
  return toBody(floorsOf(home).filter((one) => one.id !== floor.id))
}
