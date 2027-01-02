// One chore in the list. A tap on its name opens its page. Only the round check logs (LogButton): 1, now,
// in the whole home, or in the picked room. "⋯" opens LogSheet with the fields for another day, an
// amount and a note, and to take back your own log of today. A chore with a list or a required note has
// no default, so its check opens LogSheet, with the fields closed. So does one of a kind of room that is
// there twice: "Which bathroom?", but not in a row under one bathroom. After a log, Undo stands left of
// "⋯" until its time is up.
// useChoreRow.js has what a tap does, and useRowLog.js the log and the undo.

import { useId, useRef } from 'react'
import { Link } from 'react-router'
import { useNewInView } from '../browser/useNewInView'
import { MoreIcon } from '../components/icons'
import { showsPoints } from '../points/pointsShown'
import { chorePageFromList } from '../stats/chorePage'
import { nameWithPlace } from '../rooms/choreGroups'
import { roomsToCount } from '../rooms/roomsOfChore'
import { placeWords } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { lastDoneText } from '../time/time'
import DoneToday from './DoneToday'
import { howMuchToday } from './howMuchToday'
import LastHere, { LastInGroup } from './LastHere'
import { lastLoggedIn } from './lastLogged'
import LogButton from './LogButton'
import RoomsLeft from './RoomsLeft'
import RowMessages from './RowMessages'
import RowSheet from './RowSheet'
import TapPoints from './TapPoints'
import UndoButton from './UndoButton'
import { useChoreRow } from './useChoreRow'

// showLastDone: "Last done 12 days ago" in place of the points, when no rooms are picked. A household
// that hides the points has it on every chore that was not done today.
// saysPlace: the list has no heading of the place, so a chore with the name of another one says it.
// user, onLogged, onListChanged, onFocusLost, newChoreId, onNewShown: see ChoreList. onSheetOpen gets true when the
// log sheet of the row opens, and false when it closes. hereRooms: the rooms of this chore
// in the picked room or on the picked floor: one tap logs only there. Left out while no place is picked.
// namesRooms: no heading says hereRooms, so the name does: "Vacuum: Downstairs", in "Your usual".
// isWhatIsLeft: they are the ones that were not done in a while, and the row says so.
// isInGroup: the row stands in a picked group, and a chore with no rooms says who did it last.
// isInAll: a row between the ones of all rooms. With hereRooms: "Clean the toilet" of this bathroom.
export default function ChoreRow({
  chore,
  showLastDone = false,
  saysPlace = false,
  hereRooms = null,
  namesRooms = false,
  isWhatIsLeft = false,
  isInGroup = false,
  isInAll = false,
  user,
  todayKey,
  onLogged,
  onListChanged,
  onFocusLost,
  newChoreId,
  onNewShown,
  onSheetOpen,
}) {
  const home = useHome()
  const name = rowName()
  const row = useChoreRow({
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
  })
  const { choreName, isOfToday, myLogs, refs, check, sheet, rowLog } = row
  const { lastLog } = rowLog
  const nameLink = useRef(null)
  const detailId = useId()
  useNewInView(chore.id === newChoreId, nameLink, onNewShown)

  function rowName() {
    if (hereRooms && namesRooms) {
      return `${chore.name}: ${placeWords(hereRooms, home)}`
    }
    return saysPlace ? nameWithPlace(chore, home) : chore.name
  }

  return (
    <li ref={refs.row} className="@container py-1">
      {/* A link and two buttons side by side, not one inside the other:
          screen readers and keyboards can't use a button inside a link. With large text the
          buttons go under the name: it has no room beside them. */}
      <div
        className={`flex flex-wrap items-center gap-x-2 @max-[8.5rem]:gap-x-0 ${lastLog ? 'row-with-undo' : ''}`}
      >
        <Link
          ref={nameLink}
          {...chorePageFromList(chore)}
          className="row-words -ml-2 min-h-11 min-w-0 flex-1 @max-[14rem]:basis-full rounded-lg py-2 pl-2 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
        >
          <span className="block font-marker text-lg font-bold break-words">{name}</span>{' '}
          {/* One line of fixed height, so the row keeps its height when the list loads again.
              The points always show, and names that do not fit are cut. With large text on a
              small phone, who did it has a line of its own. */}
          <span
            id={detailId}
            className="relative flex h-lh gap-x-3 overflow-hidden whitespace-nowrap text-muted @max-[14rem]:h-[2lh] @max-[14rem]:flex-col"
          >
            <Detail
              chore={chore}
              hereRooms={hereRooms}
              namesRooms={namesRooms}
              showLastDone={showLastDone}
              isWhatIsLeft={isWhatIsLeft}
              isInGroup={isInGroup}
              isInAll={isInAll}
              asksRoom={check.asksRoom}
              user={user}
              isOfToday={isOfToday}
            />
          </span>
        </Link>
        {/* Undo lies over the end of the words, which fade out there (row-with-undo). So nothing in
            the row moves when it comes and goes, and "⋯" is never under a finger that wants Undo.
            With very large text on a small phone, a narrow "⋯" leaves the room for all three. */}
        <div className="relative ml-auto shrink-0">
          {lastLog && (
            <div className="absolute top-0 right-full">
              <UndoButton
                choreName={choreName}
                countdownKey={rowLog.countdownKey}
                undoing={rowLog.undoing}
                disabled={rowLog.busy}
                onUndo={() => rowLog.undo(lastLog)}
                onTimeUp={rowLog.forgetLastLog}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => sheet.open({ withFields: true })}
            aria-label={`More for ${choreName}`}
            aria-haspopup="dialog"
            title={
              myLogs.length > 0
                ? 'Undo, another day, amount or note'
                : 'Another day, amount or note'
            }
            className="button-icon button-icon-quiet @max-[8.5rem]:w-8"
          >
            <MoreIcon />
          </button>
        </div>
        <LogButton
          ref={refs.check}
          choreName={choreName}
          describedBy={detailId}
          opensSheet={check.opensSheet}
          sending={check.sending}
          disabled={rowLog.busy}
          log={check.log}
          onTap={check.handleTap}
        />
      </div>
      <RowMessages
        ref={refs.messages}
        choreName={choreName}
        waitingText={row.waitingText}
        rowLog={rowLog}
        sheetOpen={sheet.isOpen}
      />
      <RowSheet
        sheet={sheet}
        rowLog={rowLog}
        myLogs={myLogs}
        isOfToday={isOfToday}
        chore={chore}
        hereRooms={hereRooms}
        user={user}
        onListChanged={onListChanged}
      />
    </li>
  )
}

// The line under the name: the points or when it was done last, and who did it. The props: see ChoreRow.
// asksRoom, isOfToday: from useChoreRow.
function Detail({
  chore,
  hereRooms,
  namesRooms,
  showLastDone,
  isWhatIsLeft,
  isInGroup,
  isInAll,
  asksRoom,
  user,
  isOfToday,
}) {
  const home = useHome()
  // The heading over the row says where, and the row who did it last there.
  const isUnderPlace = hereRooms !== null && !namesRooms
  const today = isUnderPlace ? null : howMuchToday(chore, home, isOfToday, hereRooms)
  // With no points, the row says when it was done last, or nothing more on a chore of today.
  const showPoints = showsPoints(user)
  const saysWhoLast = isInGroup && !today && roomsToCount(chore, home).length === 0
  const saysLastDone = !isUnderPlace && !saysWhoLast && (showLastDone || (!showPoints && !today))

  return (
    <>
      {saysLastDone && (
        <span className="shrink-0">
          {lastDoneText(lastLoggedIn(chore, home, hereRooms), user.household.timeZone)}
        </span>
      )}
      {showPoints && !saysLastDone && (
        <span className={`shrink-0 ${isUnderPlace ? 'row-points-here' : 'row-points'}`}>
          <TapPoints
            chore={chore}
            hereCount={hereRooms && (asksRoom ? 1 : hereRooms.length)}
            saysCount={namesRooms}
            today={today}
          />
        </span>
      )}
      {isWhatIsLeft && <RoomsLeft chore={chore} rooms={hereRooms} />}
      {isUnderPlace && !isWhatIsLeft && (
        <LastHere
          chore={chore}
          rooms={hereRooms}
          onlyToday={isInAll && showPoints}
          user={user}
          isOfToday={isOfToday}
        />
      )}
      {saysWhoLast && <LastInGroup chore={chore} user={user} />}
      {!isUnderPlace && !showLastDone && <DoneToday chore={chore} user={user} today={today} />}
    </>
  )
}
