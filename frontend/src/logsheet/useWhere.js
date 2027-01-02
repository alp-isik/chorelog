// Where a log was done, in the log sheet: the places to pick from, and the picked one. WhereCard
// and RoomTiles draw them.
//
// - Vacuum, for the whole home: the whole home, each floor, or rooms one by one.
// - Clean the toilet, with two bathrooms: each of them, or both.
// - Any other chore has no places, and the log says nothing about rooms.
//
// Opened from a room or a floor of the list, Vacuum starts there. Clean the toilet asks only about
// the bathrooms there: with one, it asks nothing and logs that one.
//
// Until the rooms are loaded, nobody knows which of these it is: isWaiting is on, and no log goes out.

import { useState } from 'react'
import { roomKindName } from '../rooms/kindName'
import { fullRoomName, roomLabel, WHOLE_HOME } from '../rooms/placeText'
import {
  asksWhichRoom,
  roomsForChore,
  roomsInOneTap,
  roomsOnFloor,
  sameRooms,
} from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import { useLastRooms } from './useLastRooms'

export const PICK_ROOMS = 'pick'
export const LAST_ROOMS = 'last'

function homePlaces(rooms, picked, home) {
  return [
    // A home of only a balcony and a basement has no such rooms.
    ...(rooms.length > 0 ? [{ id: 'home', name: WHOLE_HOME, rooms }] : []),
    ...home.floors
      .map((floor) => ({
        id: `floor-${floor.id}`,
        name: floor.name,
        rooms: roomsOnFloor(floor, home),
      }))
      .filter((place) => place.rooms.length > 0),
    { id: PICK_ROOMS, name: 'Pick rooms', rooms: picked },
  ]
}

function kindPlaces(rooms, home) {
  return [
    ...rooms.map((room) => ({
      id: `room-${room.id}`,
      name: roomLabel(room, rooms, home),
      rooms: [room],
    })),
    { id: 'all', name: rooms.length === 2 ? 'Both' : `All ${rooms.length}`, rooms },
  ]
}

function onlyThose(rooms, others) {
  return rooms.filter(({ id }) => others.some((other) => other.id === id))
}

// The rooms of this chore to pick from. hereRooms: see LogSheet.
function roomsToPick(chore, home, startRooms, hereRooms) {
  const rooms = roomsForChore(chore, home)
  // The log to log again can be from another room.
  if (chore.roomScope !== 'kind' || onlyThose(startRooms, hereRooms).length < startRooms.length) {
    return rooms
  }
  const here = onlyThose(rooms, hereRooms)
  return here.length > 0 ? here : rooms
}

// start: the log to log again, with its rooms, or nothing. hereRooms: see LogSheet.
export function useWhere(chore, start, hereRooms) {
  const home = useHome()
  // The ids of what was tapped, or null while the start counts.
  const [placeId, setPlaceId] = useState(null)
  const [pickedIds, setPickedIds] = useState(null)
  const [problem, setProblem] = useState(null)
  // The place of "Same as last time" goes with a tap that changes what is under it anyway.
  const [closedLast, setClosedLast] = useState(false)

  // A chore of one room has nothing to pick.
  const isWaiting = ['home', 'kind'].includes(chore.roomScope) && !home.isKnown

  const isForHome = chore.roomScope === 'home'
  const startWith = (start ? start.rooms : isForHome && hereRooms) || []
  // A room can be gone since the log.
  const startRooms = onlyThose(home.rooms, startWith)
  const rooms = roomsToPick(chore, home, startRooms, hereRooms ?? home.rooms)
  const asksOne = chore.roomScope === 'kind' && rooms.length > 1
  // The API can't know which of the bathrooms it is, or that it is the balcony: that one is not a
  // part of the whole home.
  const isOnlyBalcony = isForHome && rooms.length === 0 && home.rooms.length === 1
  const [onlyRoom = null] = isOnlyBalcony
    ? startRooms
    : !asksOne && asksWhichRoom(chore, home)
      ? rooms
      : []
  // In a home of one room there is nothing to pick.
  const picksRooms =
    isForHome && home.rooms.length > 1 && (rooms.length > 0 || startWith.length > 0)
  const hasPlaces = asksOne || picksRooms

  const picked = pickedIds ? home.rooms.filter(({ id }) => pickedIds.includes(id)) : startRooms
  const usualPlaces = asksOne ? kindPlaces(rooms, home) : homePlaces(rooms, picked, home)
  const withButton = usualPlaces.filter(({ id }) => id !== PICK_ROOMS)
  const last = useLastRooms(chore, home, withButton, picked, picksRooms && !start && !hereRooms)
  const places = last.rooms
    ? [...usualPlaces, { id: LAST_ROOMS, name: 'Same as last time', rooms: last.rooms }]
    : usualPlaces

  function startPlace() {
    if (startRooms.length === 0) {
      // With all of its rooms gone, the log is not for the whole home: ask again.
      return asksOne
        ? null
        : places.find(({ id }) => id === (startWith.length > 0 ? PICK_ROOMS : 'home'))
    }
    return places.find((place) => sameRooms(place.rooms, startRooms)) ?? null
  }
  const place = placeId ? places.find(({ id }) => id === placeId) : startPlace()

  function choose(id) {
    setClosedLast(last.isRefused)
    setPlaceId(id)
    setProblem(null)
  }

  function toggleRoom(room) {
    // A change of the rooms of last time is a pick of its own.
    const ids = place.rooms.map(({ id }) => id)
    setPlaceId(PICK_ROOMS)
    setPickedIds(ids.includes(room.id) ? ids.filter((id) => id !== room.id) : [...ids, room.id])
    setProblem(null)
  }

  // False when no room is picked: WhereCard shows it.
  function check() {
    if (!hasPlaces || place?.rooms.length > 0) {
      return true
    }
    setProblem(asksOne ? `Pick the ${roomKindName(chore.roomKind)}.` : 'Tap the rooms you did.')
    return false
  }

  // What the log says about its rooms. The API knows the room when there is nothing to pick.
  function body(doneIn = place) {
    const doneRooms = hasPlaces ? doneIn.rooms : [onlyRoom].filter(Boolean)
    return doneRooms.length > 0 ? { roomIds: doneRooms.map(({ id }) => id) } : {}
  }

  function countRooms() {
    if (hasPlaces) {
      return place?.rooms.length ?? 1
    }
    return onlyRoom ? 1 : roomsInOneTap(chore, home)
  }

  return {
    isWaiting,
    // Why the rooms did not load, or null.
    loadError: isWaiting ? home.error : null,
    reload: home.reload,
    hasPlaces,
    asksOne,
    places,
    place,
    // The picked room of a chore that asks nothing, or null.
    onlyRoomName: onlyRoom && fullRoomName(onlyRoom, home),
    keepsLastRooms: last.keepsRoom || (last.isRefused && !closedLast),
    // For the points.
    roomCount: countRooms(),
    isEmpty: hasPlaces && !(place?.rooms.length > 0),
    problem,
    choose,
    toggleRoom,
    check,
    body,
  }
}
