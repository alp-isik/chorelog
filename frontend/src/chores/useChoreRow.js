// What a row of a chore does, for the normal row (ChoreRow), the small one in the list of all rooms
// (SmallChoreRow) and the note of tonight's dinner (DinnerNote): what a tap on the check logs, and when
// it opens the log sheet. useRowLog.js does the log and the undo, and logsOfRow.js says which logs are
// for this row.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { placeWords } from '../rooms/placeText'
import { asksWhichRoom } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import { dayKey } from '../time/time'
import { isSaidInOtherRow, isSavedForRow, isSentForRow, notLoggedWords } from './logsOfRow'
import { useRowLog } from './useRowLog'

// The props of a row: see ChoreRow. Returns:
// - choreName: with the room, when the same chore stands under another one too.
// - isOfToday(log): also for the logs of today in the list, as a page can stay open past midnight.
// - myLogs: your own logs of today, the newest first.
// - waitingText: "Not logged: no connection.", or null.
// - refs: of the row, of its check (in a small row also of Undo, which takes its place), and of its
//   messages, the place of "Not logged" with "Try again".
// - check: { handleTap, opensSheet, asksRoom, sending, log }. opensSheet: a tap opens the sheet.
//   asksRoom: the sheet asks which bathroom. sending, log: a log for this row is on its way, or is in.
// - sheet: { isOpen, withFields, open({ withFields }), close, closeWhenDone }, the log sheet.
//   withFields: the three dots opened it, and they are for the fields.
// - rowLog: the log and the undo, from useRowLog.
export function useChoreRow({
  chore,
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
  const thisRow = { chore, hereRooms, isInAll }
  const refs = { row: useRef(null), check: useRef(null), messages: useRef(null) }
  const [sheetOpen, setSheetOpen] = useState(false)
  const [withFields, setWithFields] = useState(false)
  // The log that waits for another room, when a tap here asked for its words.
  const [askedFor, setAskedFor] = useState(null)
  const rowLog = useRowLog({
    chore,
    user,
    refs,
    isForRow: (roomIds) => isSentForRow(thisRow, roomIds),
    sheetOpen,
    closeSheet,
    onLogged,
    onListChanged,
    onFocusLost,
  })
  const { notLogged, lastLog } = rowLog

  // On a floor with two bathrooms, "Clean the toilet" asks which one too.
  const asksRoom = hereRooms
    ? chore.roomScope === 'kind' && hereRooms.length > 1
    : asksWhichRoom(chore, home)
  const opensSheet = chore.hasOptions || chore.requiresNote || asksRoom
  const isSilent =
    notLogged !== null && askedFor !== notLogged.body && isSaidInOtherRow(thisRow, notLogged, home)
  const isOfToday = (log) => dayKey(new Date(log.doneAt), user.household.timeZone) === todayKey
  // A log for an earlier day leaves today open.
  const fillsCheck = lastLog !== null && isOfToday(lastLog) && isSavedForRow(thisRow, lastLog)

  useEffect(() => {
    if (sheetOpen) {
      onSheetOpen(true)
      return () => onSheetOpen(false)
    }
  }, [sheetOpen, onSheetOpen])

  // While a log is not logged, a tap sends that one again. One for another room says so first.
  function handleCheckTap() {
    if (opensSheet) {
      openSheet({ withFields: false })
    } else if (isSilent) {
      setAskedFor(notLogged.body)
    } else if (notLogged) {
      rowLog.logNow(notLogged.body)
    } else {
      rowLog.logNow(hereRooms ? { roomIds: hereRooms.map(({ id }) => id) } : {})
    }
  }

  function openSheet({ withFields: opensFields }) {
    if (rowLog.busy) {
      return
    }
    rowLog.clearError()
    setWithFields(opensFields)
    setSheetOpen(true)
  }

  function closeSheet() {
    setSheetOpen(false)
    rowLog.clearError()
  }

  // The sheet gives the focus back to the button that opened it, but in a small row Undo took its
  // place: then the focus goes to Undo.
  function closeSheetWhenDone() {
    flushSync(closeSheet)
    if (document.activeElement === document.body) {
      rowLog.focusCheck()
    }
  }

  return {
    // The same chore stands under the other bathroom too: its check says which one.
    choreName: isInAll && hereRooms ? `${chore.name}: ${placeWords(hereRooms, home)}` : name,
    isOfToday,
    myLogs: (chore.myLogsToday ?? []).filter(isOfToday),
    waitingText: notLogged && !isSilent ? notLoggedWords(thisRow, notLogged, home) : null,
    refs,
    check: {
      handleTap: handleCheckTap,
      opensSheet,
      asksRoom,
      sending: rowLog.isSendingHere,
      log: fillsCheck ? lastLog : null,
    },
    sheet: {
      isOpen: sheetOpen,
      withFields,
      open: openSheet,
      close: closeSheet,
      closeWhenDone: closeSheetWhenDone,
    },
    rowLog,
  }
}
