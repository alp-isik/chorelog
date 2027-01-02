// Which logs are for one row of the list. The same chore can have many rows: one for the whole home,
// and one under each room. Only the right ones fill their check, and say "Not logged".
//
// row, in every function here: { chore, hereRooms, isInAll }, the props of ChoreRow.

import { placeWords, WHOLE_HOME } from '../rooms/placeText'
import { isOutside } from '../rooms/roomKinds'
import { sameRooms } from '../rooms/roomsOfChore'

function isOfWholeHome(chore) {
  return chore.roomScope === 'home'
}

// Does a log that is on its way fill the check of this row? roomIds: undefined is for the rooms of the
// chore. A log for another room leaves the check open: "Try again" of a tap there, or other rooms from
// the sheet.
export function isSentForRow(row, roomIds) {
  const { chore, hereRooms, isInAll } = row
  if (hereRooms) {
    return roomIds ? hasRoomsOfRow(row, roomIds) : !isOfWholeHome(chore)
  }
  // Over all rooms, a log of one room fills the check there, and not the one of the whole home.
  return !(isInAll && isOfWholeHome(chore) && roomIds)
}

// The same for a log that is saved.
export function isSavedForRow(row, { rooms }) {
  if (!row.hereRooms || !rooms) {
    return true
  }
  const roomIds = rooms.map(({ id }) => id)
  return hasRoomsOfRow(row, roomIds)
}

// "Vacuum: Downstairs" in "Your usual" is done with all of its rooms, not with one of them.
function hasRoomsOfRow({ chore, hereRooms, isInAll }, roomIds) {
  const isIn = ({ id }) => roomIds.includes(id)
  return isInAll && isOfWholeHome(chore) ? hereRooms.every(isIn) : hereRooms.some(isIn)
}

// One log of a chore waits at a time, and it can be for another room than this row.
// notLogged: that log, from useNotLogged.
function isWaitingForRow({ chore, hereRooms }, notLogged, home) {
  if (home.rooms.length === 0) {
    return true
  }
  const rooms = waitingRooms(notLogged, home)
  if (isOfWholeHome(chore)) {
    return hereRooms ? sameRooms(rooms, hereRooms) : notLogged.body.roomIds === undefined
  }
  return !hereRooms || rooms.length === 0 || sameRooms(rooms, hereRooms)
}

function waitingRooms(notLogged, home) {
  return home.rooms.filter(({ id }) => notLogged.body.roomIds?.includes(id))
}

// Over all rooms, a chore can have 40 rows. "Not logged" stands in the one that it is for, or else in
// the one of the whole home. So nothing moves above the finger.
export function isSaidInOtherRow(row, notLogged, home) {
  const { chore, hereRooms, isInAll } = row
  if (!isInAll || isWaitingForRow(row, notLogged, home)) {
    return false
  }
  if (isOfWholeHome(chore) && hereRooms) {
    return true
  }
  const rooms = waitingRooms(notLogged, home)
  return rooms.length === 1 && !(isOfWholeHome(chore) && isOutside(rooms[0].name))
}

// "Not logged: no connection.", in the row of another room with "It is for: Kitchen.", as "Try again"
// logs the rooms of the first tap. Null before a try failed.
export function notLoggedWords(row, notLogged, home) {
  if (!notLogged.text || isWaitingForRow(row, notLogged, home)) {
    return notLogged.text
  }
  const isForWholeHome = notLogged.body.roomIds === undefined
  const place = isForWholeHome ? WHOLE_HOME : placeWords(waitingRooms(notLogged, home), home)
  return place ? `${notLogged.text} It is for: ${place}.` : notLogged.text
}
