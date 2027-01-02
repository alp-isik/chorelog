// The one sheet for a log with more to say than one tap: the check of a chore with a list or a
// needed note, and "⋯" on every chore. From top to bottom: the logs of today (SheetLogs),
// where it was done (WhereCard), the fields (LogDetails), the names (SheetNames) or the rooms
// (RoomTiles), and a button that logs without a closer name (SheetLogButton). What each tap does: useSheetLog.
// The names and the pencil are the same as in the two sheets that log nothing new: CorrectSheet and
// ChangeNamesSheet.
//
// A tap on a name logs it. On a dinner the first screen has kinds: a tap on one with the arrow (Pasta)
// logs it too, and opens its dishes in the same sheet. A dish then goes on that same log
// (useKindLog). The part that opens the sheet sends the log and closes it.
//
// What shows, by chore:
// - Vacuum, with no names: where, in a home with rooms, the fields, and a blue "Log it".
// - Clean the toilet, with two bathrooms: a tile for each one, and one for both.
// - Gym, where everyone adds names: the names, ideas like "Push", and a quiet "Just log it".
// - A fixed list, like Trash with Paper and Glass: the names, and no button, as a log needs one.
// - A chore that is done in rooms, before the rooms are loaded: no button works yet (WhereWaits).
// - Dinner: its kinds, and a quiet "Just log it". In Pasta: your log with Undo, the dishes, and "Done".
// - Dinner with a fixed list, or a removed log that is logged again: a kind only opens, and its
//   button is "Just pasta".

import { pointsFor } from '../chores/chorePoints'
import StatusMessage from '../messages/StatusMessage'
import { useShowsPoints } from '../points/pointsShown'
import { KindLogButton, SheetLogButton } from './SheetButtons'
import LogDetails from './LogDetails'
import { nameOfKind, OTHER_KIND } from './nameOrder'
import PickLine from './PickLine'
import RoomTiles, { WhichRoom } from './RoomTiles'
import SheetLogs from './SheetLogs'
import SheetWithNames from './SheetWithNames'
import { loggedWorth, whichText } from './sheetWords'
import { useSheetLog } from './useSheetLog'
import WhereCard from './WhereCard'
import WhereWaits from './WhereWaits'

// canEdit: an admin. error: the API's answer to the last log. onLog(body) sends the log.
// onChangeLog, onUndoLog: with them, a tap on a kind saves it at once (see useKindLog, useRowLog).
// onListChanged loads the chores again after a change to the list. myLogs: your own logs of today,
// newest first. onUndo(log) takes one back. start: the log to log again (a removed one, or one that
// is not logged yet), or nothing. withFields: open the fields at once, for "⋯". othersLogs: the
// logs of today by the others. hereRooms: the rooms of the room or the floor that the list shows, or
// null: "Where" starts there, and only the logs of today in one of them show.
export default function LogSheet({
  chore,
  timeZone,
  canEdit,
  sending,
  error,
  onLog,
  onChangeLog,
  onUndoLog,
  myLogs = [],
  othersLogs = [],
  undoing,
  onUndo,
  onListChanged,
  onClose,
  start,
  withFields = false,
  hereRooms = null,
}) {
  const showPoints = useShowsPoints()
  const sheetLog = useSheetLog({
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
  })
  const { shownChore, where, fields, list, kindLog, hasKindLog, isHeld, showsRoomTiles, log } =
    sheetLog
  const { details, dayText } = fields
  const { kind, picked, editing, busy, nothingToPick } = list

  const buttonName = picked ?? nameOfKind(kind)
  // A typed name that is not on the list: only the button by the field logs it. The one at
  // the bottom would lose the name.
  const losesTyped = list.isNewTyped && !editing
  // A fixed list needs a pick, and a kind is one.
  const needsPick = sheetLog.isFixed && buttonName === null
  // A tile logs its room. Only the rooms of a removed log are on the button.
  const waitsForTile = showsRoomTiles && where.isEmpty
  const hasButton = !losesTyped && !needsPick && !waitsForTile
  // It is blue in a kind, for the name of a removed log, and on a chore with nothing to pick.
  const isMainButton = kind !== null || picked !== null || nothingToPick

  // Enter in the note does what the blue button does. Where a pick is still the next step, it
  // goes to the names, and the keyboard of the phone closes.
  function handleNoteEnter() {
    if (hasKindLog && !kindLog.hasFailed) {
      sheetLog.finish()
    } else if (hasButton && isMainButton) {
      log(buttonName)
    } else {
      sheetLog.namesPart.current.querySelector('button')?.focus()
    }
  }

  function footer() {
    if (hasKindLog && !losesTyped) {
      // With what the person picked last. A changed day or note goes along.
      return (
        <KindLogButton
          kindLog={kindLog}
          busy={busy}
          inert={editing}
          onDone={sheetLog.finish}
          onTryAgain={() => log(kindLog.wish.option)}
        />
      )
    }
    if (!hasButton) {
      return null
    }
    const words = {
      isPicked: picked !== null,
      onlyWay: nothingToPick,
      showPoints: showPoints && isMainButton && !where.isEmpty && !where.isWaiting,
      quantity: details.quantity,
      roomCount: where.roomCount,
      roomName: showsRoomTiles ? where.place?.name : null,
      dayText,
    }
    return (
      <SheetLogButton
        chore={shownChore}
        option={buttonName}
        words={words}
        isMain={isMainButton}
        isHeld={isHeld}
        sending={sending}
        inert={editing}
        onLog={() => log(buttonName)}
      />
    )
  }

  // "4 pts." in an open kind that is logged, else null.
  function loggedText() {
    if (!kind || !hasKindLog) {
      return null
    }
    const points = pointsFor(shownChore, kindLog.wish.option, details.quantity, where.roomCount)
    return showPoints ? loggedWorth(points, details.quantity) : ''
  }

  function line() {
    if (showsRoomTiles) {
      return <WhichRoom roomKind={shownChore.roomKind} dayText={dayText} />
    }
    return (
      !nothingToPick && (
        <PickLine
          chore={shownChore}
          list={list}
          where={where}
          quantity={details.quantity}
          dayText={dayText}
          loggedText={loggedText()}
        />
      )
    )
  }

  // Nothing of a try that failed: the words of the error say it. "Where" makes place for it, as the
  // rooms of a log do not change.
  const showsKindLog = kindLog.log !== null || (hasKindLog && kindLog.isSaving)

  return (
    <SheetWithNames
      chore={chore}
      shownChore={shownChore}
      timeZone={timeZone}
      list={list}
      quantity={details.quantity}
      roomCount={where.roomCount}
      hasPencil={canEdit}
      isHeld={isHeld}
      keepsText={kindLog.log !== null}
      error={error}
      line={line()}
      footer={footer()}
      namesRef={sheetLog.namesPart}
      overNames={
        <>
          {showsRoomTiles && (
            <div inert={editing} className="inert:opacity-40">
              <RoomTiles
                chore={shownChore}
                timeZone={timeZone}
                places={where.places}
                quantity={details.quantity}
                busy={busy}
                problem={where.problem}
                onTap={sheetLog.tapTile}
              />
            </div>
          )}
          {kind && sheetLog.savesKinds && (
            <p className={`mt-3 mb-2 ${editing ? 'opacity-40' : ''}`}>
              <span className="font-bold">{whichText(kind, kind.kindKey === OTHER_KIND)}</span>{' '}
              <span className="text-muted">Only if you want.</span>
            </p>
          )}
        </>
      }
      onPick={log}
      onOpenKind={sheetLog.openKind}
      onAdd={sheetLog.addAndLog}
      onListChanged={onListChanged}
      onClose={sheetLog.close}
    >
      <div inert={editing} className="inert:opacity-40">
        {where.onlyRoomName && <p className="font-bold break-words">{where.onlyRoomName}</p>}
        <SheetLogs
          chore={shownChore}
          timeZone={timeZone}
          othersLogs={othersLogs}
          myLogs={myLogs}
          hereRooms={hereRooms}
          kindLog={kindLog}
          showsKindLog={showsKindLog}
          busy={busy}
          undoing={undoing}
          onUndo={onUndo}
          onUndoKindLog={sheetLog.undoKindLog}
        />
        <WhereWaits where={where} />
        {where.hasPlaces && !showsRoomTiles && !showsKindLog && (
          <WhereCard
            ref={sheetLog.wherePart}
            chore={shownChore}
            where={where}
            quantity={details.quantity}
          />
        )}
        <LogDetails
          chore={shownChore}
          timeZone={timeZone}
          fields={fields}
          onChange={sheetLog.changeDetails}
          onNoteEnter={handleNoteEnter}
        />
      </div>
      {/* The message on the page is behind the sheet, where a screen reader does not read it. */}
      <StatusMessage
        text={kindLog.log && `Logged ${kindLog.log.option?.label ?? shownChore.name}.`}
        className="sr-only"
      />
    </SheetWithNames>
  )
}
