// What both rows of a chore do, the normal one (ChoreRow) and the small one in the list of all rooms
// (SmallChoreRow): what a tap on the check logs, when it opens the log sheet, and which words show
// under it. useRowLog.js does the log and the undo.

import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { placeWords, WHOLE_HOME } from '../rooms/placeText'
import { asksWhichRoom, sameRooms } from '../rooms/roomsOfChore'
import { isOutside } from '../rooms/roomKinds'
import { useHome } from '../rooms/useHome'
import { dayKey } from '../time/time'
import { useRowLog } from './useRowLog'

// The props of a row: see ChoreRow. Returns what useRowLog returns, and:
// - sheetOpen, fromDots: is the log sheet open, and did the three dots open it? They are for the fields.
// - openSheet({ withFields }), closeSheet, closeSheetWhenDone.
// - opensSheet: a tap on the check opens the sheet. asksRoom: it asks which bathroom.
// - handleCheckTap. choreName: with the room, when the same chore stands under another one too.
// - isOfToday(log): also for the logs of today in the list, as a page can stay open past midnight.
// - myLogs: your own logs of today, the newest first, for Undo in the log sheet. myLog: the newest, or null.
// - checkLog: the log that fills the check, or null.
// - waitingText: "Not logged: no connection.", or nothing.
export function useChoreRow({
  task,
  name,
  hereRooms,
  isInAll,
  user,
  todayKey,
  onLogged,
  onListChanged,
  onFocusLost,
  onSheetOpen,
}) {
  const home = useHome()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [fromDots, setFromDots] = useState(false)
  // The log that waits, when a tap here asked for its words.
  const [askedFor, setAskedFor] = useState(null)
  const isOfWholeHome = task.roomScope === 'home'
  // A log for another room leaves the check of this one open: "Try again" of a tap there, or other
  // rooms from the sheet. A body with no rooms is for the ones of the chore.
  function isOnItsWayHere(ids) {
    if (hereRooms) {
      return ids ? hasRoomOfHere(ids) : !isOfWholeHome
    }
    // Over all rooms, a log of one room fills the check there, and not the one of the whole home.
    return !(isInAll && isOfWholeHome && ids)
  }
  // "Vacuum: Downstairs" in "Your usual" is done with all of its rooms, not with one of them.
  function hasRoomOfHere(ids) {
    const isIn = ({ id }) => ids.includes(id)
    return isInAll && isOfWholeHome ? hereRooms.every(isIn) : hereRooms.some(isIn)
  }
  const log = useRowLog({
    task,
    user,
    isHere: isOnItsWayHere,
    sheetOpen,
    closeSheet,
    onLogged,
    onListChanged,
    onFocusLost,
  })
  const { notLogged, lastLog, busy, clearError, focusCheck, logNow } = log

  // On a floor with two bathrooms, "Clean the toilet" asks which one too.
  const asksRoom = hereRooms
    ? task.roomScope === 'kind' && hereRooms.length > 1
    : asksWhichRoom(task, home)
  const opensSheet = task.hasOptions || task.requiresComment || asksRoom
  const isOfToday = (one) => dayKey(new Date(one.completedAt), user.group.timeZone) === todayKey
  const myLogs = (task.myLogsToday ?? []).filter(isOfToday)
  const isLogHere =
    !hereRooms || !lastLog?.rooms || hasRoomOfHere(lastLog.rooms.map(({ id }) => id))

  useEffect(() => {
    if (sheetOpen) {
      onSheetOpen(true)
      return () => onSheetOpen(false)
    }
  }, [sheetOpen, onSheetOpen])

  // A chore can stand in more rooms, and one log of it waits at a time: this one can be for another.
  const waitingIds = notLogged?.body.roomIds
  const waitingRooms = home.rooms.filter(({ id }) => waitingIds?.includes(id))
  const isForHere = isWaitingForHere()
  const isSilent = isSaidElsewhere() && askedFor !== notLogged.body

  function isWaitingForHere() {
    if (!notLogged || home.rooms.length === 0) {
      return true
    }
    if (isOfWholeHome) {
      return hereRooms ? sameRooms(waitingRooms, hereRooms) : waitingIds === undefined
    }
    return !hereRooms || waitingRooms.length === 0 || sameRooms(waitingRooms, hereRooms)
  }

  // Over all rooms, a chore can have 40 rows. The words stand in the one that they are for, or else in
  // the one of the whole home. So nothing moves above the finger.
  function isSaidElsewhere() {
    if (!isInAll || isForHere) {
      return false
    }
    if (isOfWholeHome && hereRooms) {
      return true
    }
    return waitingRooms.length === 1 && !(isOfWholeHome && isOutside(waitingRooms[0].name))
  }

  // "Try again" logs the rooms of the first tap, also when another room shows by then.
  function waitingText() {
    if (!notLogged?.text || isSilent) {
      return null
    }
    const place = waitingIds === undefined ? WHOLE_HOME : placeWords(waitingRooms, home)
    return isForHere || !place ? notLogged.text : `${notLogged.text} It is for: ${place}.`
  }

  function openSheet({ withFields }) {
    if (busy) {
      return
    }
    clearError()
    setFromDots(withFields)
    setSheetOpen(true)
  }

  function closeSheet() {
    setSheetOpen(false)
    clearError()
  }

  // The sheet gives the focus back to the button that opened it, but in a small row Undo took its
  // place: then the focus goes to Undo.
  function closeSheetWhenDone() {
    flushSync(closeSheet)
    if (document.activeElement === document.body) {
      focusCheck()
    }
  }

  // While a log is not logged, a tap sends that one again. One for another room says so first.
  function handleCheckTap() {
    if (opensSheet) {
      openSheet({ withFields: false })
    } else if (isSilent) {
      setAskedFor(notLogged.body)
    } else {
      logNow(notLogged?.body ?? (hereRooms ? { roomIds: hereRooms.map(({ id }) => id) } : {}))
    }
  }

  return {
    ...log,
    sheetOpen,
    fromDots,
    openSheet,
    closeSheet,
    closeSheetWhenDone,
    opensSheet,
    asksRoom,
    handleCheckTap,
    // The same chore stands under the other bathroom too: its check says which one.
    choreName: isInAll && hereRooms ? `${task.name}: ${placeWords(hereRooms, home)}` : name,
    isOfToday,
    myLogs,
    myLog: myLogs[0] ?? null,
    // A log for an earlier day leaves today open.
    checkLog: lastLog && isLogHere && isOfToday(lastLog) ? lastLog : null,
    waitingText: waitingText(),
  }
}
