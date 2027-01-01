// The one sheet for a log with more to say than one tap: the check of a chore with a list or a
// needed note, and "⋯" on every chore. From top to bottom: the logs of today (SheetLogs),
// where it was done (WhereCard), the fields (LogDetails), the names (SheetNames) or the rooms
// (RoomTiles), and a button that logs without a closer name. Which screen shows, and Back:
// useSheetScreen.
//
// A tap on a name logs it. On a dinner the first screen has kinds: a tap on one with the arrow (Pasta)
// logs it too, and opens its dishes in the same sheet. A dish then goes on that same log
// (useKindLog). For an admin, the pencil turns a tap on a name into "change it" (NameSheet) and logs
// nothing. A kind still opens, and has a button of its own to change it. The form of a chore opens
// the sheet only for that (onlyEdit). The part that opens the sheet sends the log and closes it.
//
// What shows, by chore:
// - Vacuum, with no names: where, in a home with rooms, the fields, and a blue "Log it".
// - Clean the toilet, with two bathrooms: a tile for each one, and one for both.
// - Gym, where everyone adds names: the names, ideas like "Push", and a quiet "Just log it".
// - A fixed list, like Trash with Paper and Glass: the names, and no button, as a log needs one.
// - A chore that is done in rooms, before the rooms are loaded: no button works yet (WhereWaits).
// - Dinner: its kinds, and a quiet "Just log it". In Pasta: your log with Undo, the dishes, and "Done".
// - A dinner of a fixed list that the dinner note corrects: the dishes, and no fields (onCorrect).
// - Dinner with a fixed list, or a removed log that is logged again: a kind only opens, and its
//   button is "Just pasta".

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { activeOptions, ofOneRoom, pointsFor } from '../chores/chorePoints'
import { isSameLabel } from '../chores/optionNames'
import { EditSwitch } from '../components/EditMode'
import { PencilIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import StatusMessage from '../messages/StatusMessage'
import Toast from '../messages/Toast'
import { useStatusText } from '../messages/useStatusText'
import { useShowsPoints } from '../points/pointsShown'
import { roomKindName } from '../rooms/kindName'
import { freeIdeas, ideasForChore } from './ideas'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody } from './logInput'
import { NewNameChips } from './NameButtons'
import {
  countUses,
  firstNames,
  listHasKinds,
  namesUnder,
  opensNames,
  OTHER_KIND,
} from './nameOrder'
import NameSheet from './NameSheet'
import OwnName from './OwnName'
import RoomTiles from './RoomTiles'
import SheetLogs from './SheetLogs'
import SheetNames from './SheetNames'
import { buttonText, loggedWorth, pickText, whichText } from './sheetWords'
import SteadyLine from './SteadyLine'
import { useAddName } from './useAddName'
import { useKindLog } from './useKindLog'
import { useLogDetails } from './useLogDetails'
import { useSheetScreen } from './useSheetScreen'
import { useWhere } from './useWhere'
import WhereCard from './WhereCard'
import WhereWaits from './WhereWaits'

// After the last change of the day, the amount or the note of a saved log.
const SAVE_AFTER_MS = 700
const EDIT_LINE = 'Tap one to change it. Dashed: tap to add.'
const EDIT_KINDS_LINE = 'Open a kind to change its dishes.'

// What the names on this screen are worth, before the priority, or null when they differ. The
// points of the chore itself count only where a log needs no name.
function usualPointsOf(task, options, { kind, isFixed, hasKinds }) {
  if (kind) {
    return kind.points
  }
  if (!isFixed || hasKinds) {
    return task.basePoints
  }
  const [first] = options
  return options.every((option) => option.points === first.points) ? first.points : null
}

// The name that the button at the bottom logs, or null for a log without one. "Other" says
// nothing about a dinner, so that log has no name.
function nameOfButton(picked, kind) {
  if (picked) {
    return picked
  }
  return kind?.kindKey === OTHER_KIND ? null : kind
}

// canEdit: an admin. error: the API's answer to the last log. onLog(body) sends the log.
// onChangeLog, onUndoLog: with them, a tap on a kind saves it at once (see useKindLog, useRowLog).
// onCorrect(option): the sheet only asks for another name for the log in start, and logs nothing new.
// onListChanged loads the chores again after a change to the list. myLogs: your own logs of today,
// newest first. onUndo(log) takes one back. start: the log to log again (a removed one, or one that
// is not logged yet), or nothing. withFields: open the fields at once, for "⋯". othersLogs: the
// logs of today by the others. hereRooms: the rooms of the room or the floor that the list shows, or
// null: "Where" starts there, and only the logs of today in one of them show. onlyEdit: only the names, to change them, and "Done". It needs no
// props of a log.
export default function LogSheet({
  task: chore,
  timeZone,
  canEdit,
  sending,
  error,
  onLog,
  onChangeLog,
  onUndoLog,
  onCorrect = null,
  myLogs = [],
  othersLogs = [],
  undoing,
  onUndo,
  onListChanged,
  onClose,
  start,
  withFields = false,
  hereRooms = null,
  onlyEdit = false,
}) {
  const showPoints = useShowsPoints()
  const where = useWhere(chore, start, hereRooms)
  const task = where.roomCount > 0 ? ofOneRoom(chore) : chore
  const options = activeOptions(task)
  // Counted when the sheet opens: no name changes its place while it is open.
  const [uses] = useState(() => countUses(options))
  const [editing, setEditing] = useState(onlyEdit)
  // The name that the small sheet changes, or null.
  const [changedName, setChangedName] = useState(null)
  const isOnlyFields = options.length === 0 && ideasForChore(task.name).length === 0
  const fields = useLogDetails(task, timeZone, {
    start,
    // Also on a chore with nothing to pick, or that needs a note. Under the floors and rooms they
    // are closed: "Where" comes first.
    startsOpen:
      task.requiresComment ||
      (where.asksOne
        ? withFields
        : !where.hasPlaces && !where.isWaiting && (withFields || isOnlyFields)),
  })
  const { adding, addError, setAddError, add } = useAddName(task, onListChanged)
  // The open fields would push the names of the next screen out of view: they close to a line that says
  // what they hold.
  const screen = useSheetScreen(options, start?.option?.id ?? null, () => {
    fields.closeIfFine()
    setAddError(null)
  })
  const { kind, picked, ownOpen, typed, setTyped, heading, nameField, goTo } = screen
  const message = useStatusText()
  const wherePart = useRef(null)
  const namesPart = useRef(null)
  const editSwitch = useRef(null)

  const kindLog = useKindLog({ timeZone, onLog, onChangeLog, onDone: onClose })
  // From the first tap on a kind, all that is tapped is for that one log.
  const hasKindLog = kindLog.wish !== null
  const canTap = hasKindLog ? !kindLog.isClosing : !sending
  const busy = adding || undoing || !canTap
  // Nothing can be logged now.
  const isHeld = busy || where.isWaiting
  const { details, dayText } = fields
  const hasKinds = listHasKinds(options)
  const names = kind ? namesUnder(kind, options, uses) : firstNames(options, uses)
  // Everyone may log without a name, and add one, where the list is not fixed.
  const isFixed = Boolean(onCorrect) || (task.hasOptions && !task.membersAddOptions)
  const savesKinds = Boolean(onChangeLog) && !isFixed
  const ideas = isFixed ? [] : freeIdeas(task, options, kind)
  const isEmpty = names.length === 0 && ideas.length === 0
  // A chore with no names and no ideas: the sheet is for its fields.
  const nothingToPick = isEmpty && !kind
  // The rooms take the place of the names.
  const showsRoomTiles = where.asksOne && nothingToPick && !onlyEdit
  // A new name says nothing on a chore like Vacuum. With the pencil it is there, so an admin can
  // give any chore a list. On a list that is still empty, everyone adds the first name.
  const mayAdd = editing || (!isFixed && (!nothingToPick || task.hasOptions))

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
    if (onCorrect) {
      if (!busy) {
        onCorrect(option)
      }
      return
    }
    if (isHeld || !check(place)) {
      return
    }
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
    if (editing || !savesKinds) {
      goTo(option.id)
      return
    }
    if (isHeld || !check()) {
      return
    }
    const named = nameOfButton(null, option)
    goTo(option.id)
    if (!kindLog.log || kindLog.hasFailed || kindLog.wish.option?.id !== named?.id) {
      putKindLog(named, { isLast: false })
    }
  }

  // Another day, amount or note goes on the saved log by itself.
  function saveDetails() {
    const isKept = hasKindLog && !kindLog.hasFailed && !kindLog.isClosing
    if (
      isKept &&
      kindLog.wish.details !== details &&
      checkDetails(task, details, timeZone) === null
    ) {
      putKindLog(kindLog.wish.option, { isLast: false })
    }
  }
  const saveLater = useEffectEvent(saveDetails)
  useEffect(() => {
    const timer = setTimeout(() => saveLater(), SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [details])

  function close() {
    saveDetails()
    onClose()
  }

  // A wrong day or an empty note that is needed keeps the sheet open, and says so.
  function finish() {
    if (!fields.check()) {
      return
    }
    close()
  }

  async function undoKindLog() {
    if (await onUndoLog(kindLog.log)) {
      kindLog.forget()
      goTo(null)
    }
  }

  function tapName(option) {
    if (opensNames(option, options)) {
      openKind(option)
    } else if (editing) {
      setChangedName(option)
    } else {
      log(option)
    }
  }

  // Where a new name goes. In a kind: under it. On the first screen of a dinner the API
  // picks the kind by the words, and in edit mode the name is a new kind.
  function parentOfNew() {
    if (kind) {
      return { parentId: kind.id }
    }
    return hasKinds && editing ? { parentId: null } : {}
  }

  // place: the tapped tile, see log.
  async function addAndLog(label, place) {
    if (isHeld || !check(place)) {
      return
    }
    const added = await add(label, parentOfNew())
    if (added && hasKindLog) {
      putKindLog(added, { isLast: true })
    } else if (added) {
      onLog({ ...detailsBody(details, timeZone), ...where.body(place), selectedOptionId: added.id })
    }
  }

  // A name that is typed by then goes with the log. Its room stays picked: with a name on the list,
  // "Where" takes the place of the tiles.
  function tapTile(place) {
    if (!isNewTyped) {
      log(null, place)
      return
    }
    where.choose(place.id)
    addAndLog(typed, place)
  }

  async function addOnly(label) {
    if (busy) {
      return
    }
    const added = await add(label, parentOfNew())
    if (!added) {
      return
    }
    flushSync(() => setTyped(''))
    // The button that adds the typed name went away.
    if (document.activeElement === document.body) {
      nameField.current?.focus()
    }
    message.showBriefly(`Added ${added.label}.`)
    // On a fixed list it has no points yet.
    if (isFixed && showPoints) {
      setChangedName(added)
    }
  }

  // The fields push the names down, on a small phone out of view. After the pick of another
  // day they come back, so a tap on one is still the next step.
  function handleDetails(changes) {
    flushSync(() => fields.change(changes))
    if (changes.day && (!nothingToPick || showsRoomTiles)) {
      namesPart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  // The small sheet saved or removed a name. The button of the name may go away with
  // the next list, so the focus goes to the crossed-out pencil, or the title: they stay.
  function handleNameChanged(text) {
    flushSync(() => setChangedName(null))
    message.showBriefly(text)
    onListChanged()
    const stays = editSwitch.current ?? heading.current
    stays.focus({ preventScroll: true })
  }

  // The points show once: in the line over the names on the first screen, else on the blue
  // button. A name has its own only when they are not the usual ones here.
  const usualPoints = showPoints ? usualPointsOf(task, options, { kind, isFixed, hasKinds }) : null
  const firstLine = pickText(
    task,
    where.isEmpty || where.isWaiting ? null : usualPoints,
    details.quantity,
    dayText,
    where.roomCount,
  )

  const editLine = hasKinds && !kind ? EDIT_KINDS_LINE : EDIT_LINE

  function sheetLine() {
    if (editing) {
      return editLine
    }
    if (kind && hasKindLog) {
      const points = pointsFor(task, kindLog.wish.option, details.quantity, where.roomCount)
      return showPoints ? loggedWorth(points, details.quantity) : ''
    }
    if (isEmpty) {
      return ''
    }
    return kind || picked ? pickText(task, null, details.quantity, dayText) : firstLine
  }

  function titleLine() {
    if (showsRoomTiles) {
      return (
        <p className="text-muted">
          <span className="font-bold text-ink">Which {roomKindName(task.roomKind)}?</span> Tap one
          to log it{dayText}.
        </p>
      )
    }
    if (nothingToPick) {
      return null
    }
    return (
      <SteadyLine
        shown={sheetLine()}
        others={onlyEdit ? [] : [firstLine, editLine]}
        bold={dayText !== '' && !editing}
      />
    )
  }

  const buttonName = nameOfButton(picked, kind)
  // A typed name that is not on the list: only the button by the field logs it. The one at
  // the bottom would lose the name.
  const isNewTyped =
    ownOpen && typed.trim() !== '' && !options.some((option) => isSameLabel(option.label, typed))
  const losesTyped = isNewTyped && !editing
  // A fixed list needs a pick, and a kind is one.
  const needsPick = isFixed && buttonName === null
  // A tile logs its room. Only the rooms of a removed log are on the button.
  const waitsForTile = showsRoomTiles && where.isEmpty
  const hasButton = !losesTyped && !needsPick && !waitsForTile
  // It is blue in a kind, for the name of a removed log, and on a chore with nothing to pick.
  const isMainButton = kind !== null || picked !== null || nothingToPick

  // Enter in the note does what the blue button does. Where a pick is still the next step, it
  // goes to the names, and the keyboard of the phone closes.
  function handleNoteEnter() {
    if (hasKindLog && !kindLog.hasFailed) {
      finish()
      return
    }
    if (hasButton && isMainButton) {
      log(buttonName)
      return
    }
    namesPart.current.querySelector('button')?.focus()
  }

  // With what the person picked last. A changed day or note goes along.
  function kindLogButton() {
    const { hasFailed, isClosing } = kindLog
    const handleTap = () => (hasFailed ? log(kindLog.wish.option) : finish())
    return (
      <button
        type="button"
        onClick={handleTap}
        aria-disabled={busy}
        inert={editing}
        className="button-primary min-h-12 inert:opacity-40"
      >
        {isClosing ? 'Logging…' : hasFailed ? 'Try again' : 'Done'}
      </button>
    )
  }

  function footerButton() {
    if (onlyEdit) {
      return (
        <button type="button" onClick={onClose} className="button-primary min-h-12">
          Done
        </button>
      )
    }
    if (hasKindLog && !losesTyped) {
      return kindLogButton()
    }
    if (!hasButton) {
      return null
    }
    const words = buttonText(task, buttonName, {
      isPicked: picked !== null,
      onlyWay: nothingToPick,
      showPoints: showPoints && !onCorrect && isMainButton && !where.isEmpty && !where.isWaiting,
      quantity: details.quantity,
      roomCount: where.roomCount,
      roomName: showsRoomTiles ? where.place?.name : null,
      dayText,
    })
    return (
      <button
        type="button"
        onClick={() => log(buttonName)}
        aria-disabled={isHeld}
        inert={editing}
        className={`${isMainButton ? 'button-primary' : 'button-outline w-full'} min-h-12 inert:opacity-40`}
      >
        {sending ? (onCorrect ? 'Changing…' : 'Logging…') : words}
      </button>
    )
  }

  // Nothing of a try that failed: the words of the error say it. "Where" makes place for it, as the
  // rooms of a log do not change.
  const showsKindLog = kindLog.log !== null || (hasKindLog && kindLog.isSaving)
  const nameProps = {
    task,
    timeZone,
    usualPoints,
    quantity: details.quantity,
    roomCount: where.roomCount,
    editing,
    // With the pencil, a tap changes the name.
    busy: editing ? busy : isHeld,
    opens: (option) => opensNames(option, options),
    onTap: tapName,
  }
  const addName = editing ? addOnly : addAndLog
  const newChips = mayAdd && (
    <NewNameChips
      ideas={ideas}
      busy={nameProps.busy}
      onIdea={addName}
      ownLabel={hasKinds && editing && !kind ? 'New kind' : 'Your own'}
      ownOpen={ownOpen}
      onOpenOwn={screen.openOwn}
    />
  )
  const ownPart = mayAdd && ownOpen && (
    <OwnName
      fieldRef={nameField}
      options={options}
      typed={typed}
      onType={setTyped}
      nameProps={nameProps}
      onAdd={addName}
    />
  )

  return (
    <Sheet
      tall
      title={kind ? kind.label : task.name}
      titleRef={heading}
      onBack={kind ? () => goTo(null) : undefined}
      onClose={close}
      keepsText={kindLog.log !== null}
      tools={
        canEdit &&
        !onlyEdit && (
          <EditSwitch
            ref={editSwitch}
            editing={editing}
            onToggle={() => setEditing((on) => !on)}
            isInSheet
          />
        )
      }
      line={titleLine()}
      footer={footerButton()}
      toast={<Toast text={message.text} />}
    >
      {!onlyEdit && (
        <div inert={editing} className="inert:opacity-40">
          {where.onlyRoomName && <p className="font-bold break-words">{where.onlyRoomName}</p>}
          <SheetLogs
            task={task}
            timeZone={timeZone}
            othersLogs={othersLogs}
            myLogs={myLogs}
            hereRooms={hereRooms}
            kindLog={kindLog}
            showsKindLog={showsKindLog}
            busy={busy}
            undoing={undoing}
            onUndo={onUndo}
            onUndoKindLog={undoKindLog}
          />
          {!onCorrect && <WhereWaits where={where} />}
          {where.hasPlaces && !showsRoomTiles && !showsKindLog && !onCorrect && (
            <WhereCard ref={wherePart} task={task} where={where} quantity={details.quantity} />
          )}
          {!onCorrect && (
            <LogDetails
              task={task}
              timeZone={timeZone}
              fields={fields}
              onChange={handleDetails}
              onNoteEnter={handleNoteEnter}
            />
          )}
        </div>
      )}
      {/* The message on the page is behind the sheet, where a screen reader does not read it. */}
      <StatusMessage
        text={kindLog.log && `Logged ${kindLog.log.option?.label ?? task.name}.`}
        className="sr-only"
      />
      <div className="relative">
        <ErrorMessage text={addError?.text ?? error} className="mb-3" />
      </div>
      {editing && kind && (
        <button type="button" onClick={() => setChangedName(kind)} className="button-text mb-2">
          <PencilIcon />
          Change “{kind.label}”
        </button>
      )}
      <div ref={namesPart} className="scroll-my-3">
        {showsRoomTiles && (
          <div inert={editing} className="inert:opacity-40">
            <RoomTiles
              task={task}
              timeZone={timeZone}
              places={where.places}
              quantity={details.quantity}
              busy={busy}
              problem={where.problem}
              onTap={tapTile}
            />
          </div>
        )}
        {kind && savesKinds && !onlyEdit && (
          <p className={`mt-3 mb-2 ${editing ? 'opacity-40' : ''}`}>
            <span className="font-bold">{whichText(kind, kind.kindKey === OTHER_KIND)}</span>{' '}
            <span className="text-muted">Only if you want.</span>
          </p>
        )}
        <SheetNames
          kind={kind}
          names={names}
          nameProps={nameProps}
          newChips={newChips}
          ownPart={ownPart}
        />
      </div>

      {changedName && (
        <NameSheet
          task={chore}
          option={chore.options.find(({ id }) => id === changedName.id) ?? changedName}
          onDone={handleNameChanged}
          onListChanged={onListChanged}
          onClose={() => setChangedName(null)}
        />
      )}
    </Sheet>
  )
}
