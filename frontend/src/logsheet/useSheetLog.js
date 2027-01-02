// What a tap in the log sheet does (LogSheet draws it): it checks the place, the day and the note, and
// sends one log. On a dinner, a tap on a kind sends it at once, and what is tapped after that corrects
// that same log (useKindLog).

import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { activeOptions, ofOneRoom } from '../chores/chorePoints'
import { ideasForChore } from './ideas'
import { detailsBody } from './logInput'
import { nameOfKind } from './nameOrder'
import { useKindLog } from './useKindLog'
import { useLogDetails } from './useLogDetails'
import { useNameList } from './useNameList'
import { useSaveDetails } from './useSaveDetails'
import { useWhere } from './useWhere'

// chore: as the API has it. The rest: see LogSheet.
//
// Returns:
// - shownChore: the chore, with the points of one room when it is done in rooms.
// - where, fields, list, kindLog: what useWhere, useLogDetails, useNameList and useKindLog return.
// - hasKindLog: a kind was tapped. savesKinds: a tap on one saves it, and does not only open it.
// - isFixed: a log needs a name from the list. isHeld: nothing can be logged now.
// - showsRoomTiles: the rooms take the place of the names.
// - wherePart, namesPart: the refs of "Where" and of the names or the tiles.
// - log(option), openKind(option), addAndLog(label), tapTile(place): the taps that log.
// - undoKindLog, changeDetails(changes), finish ("Done"), close (the cross).
export function useSheetLog({
  chore,
  timeZone,
  start,
  withFields,
  hereRooms,
  sending,
  undoing,
  onLog,
  onChangeLog,
  onUndoLog,
  onListChanged,
  onClose,
}) {
  const where = useWhere(chore, start, hereRooms)
  const shownChore = where.roomCount > 0 ? ofOneRoom(chore) : chore
  const isOnlyFields =
    activeOptions(shownChore).length === 0 && ideasForChore(shownChore.name).length === 0
  const fields = useLogDetails(shownChore, timeZone, {
    start,
    // Also on a chore with nothing to pick, or that needs a note. Under the floors and rooms they
    // are closed: "Where" comes first.
    startsOpen:
      shownChore.requiresNote ||
      (where.asksOne
        ? withFields
        : !where.hasPlaces && !where.isWaiting && (withFields || isOnlyFields)),
  })
  const { details } = fields

  const kindLog = useKindLog({ timeZone, onLog, onChangeLog, onDone: onClose })
  // From the first tap on a kind, all that is tapped is for that one log.
  const hasKindLog = kindLog.wish !== null
  const canTap = hasKindLog ? !kindLog.isClosing : !sending
  const saveDetails = useSaveDetails(shownChore, details, timeZone, kindLog, where)

  // Everyone may log without a name, and add one, where the list is not fixed.
  const isFixed = shownChore.hasOptions && !shownChore.membersAddOptions
  const savesKinds = Boolean(onChangeLog) && !isFixed
  const list = useNameList(shownChore, {
    isFixed,
    startId: start?.option?.id ?? null,
    isBusy: undoing || !canTap,
    // The open fields would push the names of the next screen out of view: they close to a line that
    // says what they hold.
    onLeave: fields.closeIfFine,
    onListChanged,
  })
  const { nothingToPick, goTo } = list
  const isHeld = list.busy || where.isWaiting
  const showsRoomTiles = where.asksOne && nothingToPick
  const wherePart = useRef(null)
  const namesPart = useRef(null)

  // False when the log misses its place, its day or its note: that part says so.
  function check(place) {
    if (place || where.check()) {
      return fields.check()
    }
    whereField().focus()
    return false
  }

  // The first tile, the first room to tap, or the first bathroom.
  function whereField() {
    if (showsRoomTiles) {
      return namesPart.current.querySelector('button')
    }
    const part = wherePart.current
    return part.querySelector('[type=checkbox]') ?? part.querySelector('input')
  }

  // option: the picked name, or null for a log without one. place: the tapped tile, else what is
  // picked in "Where".
  function log(option, place) {
    if (!isHeld && check(place)) {
      send(option, place)
    }
  }

  function send(option, place) {
    if (hasKindLog) {
      putKindLog(option, { isLast: true })
      return
    }
    const body = { ...detailsBody(details, timeZone), ...where.body(place) }
    onLog(option ? { ...body, selectedOptionId: option.id } : body)
  }

  function putKindLog(option, { isLast }) {
    kindLog.put({ option, details, rooms: where.body(), isLast })
  }

  // Saved before the dish: who puts the phone away here has logged dinner. The same kind again
  // only opens.
  function openKind(option) {
    if (!savesKinds) {
      goTo(option.id)
      return
    }
    if (isHeld || !check()) {
      return
    }
    const named = nameOfKind(option)
    goTo(option.id)
    if (!kindLog.log || kindLog.hasFailed || kindLog.wish.option?.id !== named?.id) {
      putKindLog(named, { isLast: false })
    }
  }

  async function undoKindLog() {
    if (await onUndoLog(kindLog.log)) {
      kindLog.forget()
      goTo(null)
    }
  }

  async function addAndLog(label, place) {
    if (isHeld || !check(place)) {
      return
    }
    const added = await list.add(label)
    if (added) {
      send(added, place)
    }
  }

  // A name that is typed by then goes with the log. Its room stays picked: with a name on the list,
  // "Where" takes the place of the tiles.
  function tapTile(place) {
    if (!list.isNewTyped) {
      log(null, place)
      return
    }
    where.choose(place.id)
    addAndLog(list.typed, place)
  }

  function close() {
    saveDetails()
    onClose()
  }

  // A wrong day or an empty note that is needed keeps the sheet open, and says so.
  function finish() {
    if (fields.check()) {
      close()
    }
  }

  // The fields push the names down, on a small phone out of view. After the pick of another
  // day they come back, so a tap on one is still the next step.
  function changeDetails(changes) {
    flushSync(() => fields.change(changes))
    if (changes.day && (!nothingToPick || showsRoomTiles)) {
      namesPart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  return {
    shownChore,
    where,
    fields,
    list,
    kindLog,
    hasKindLog,
    savesKinds,
    isFixed,
    isHeld,
    showsRoomTiles,
    wherePart,
    namesPart,
    log,
    openKind,
    addAndLog,
    tapTile,
    undoKindLog,
    changeDetails,
    finish,
    close,
  }
}
