// A chore of the whole home under one of its rooms, in the list of all rooms (HomeChores): Vacuum
// stands there once for each room, so it is small, two next to each other. One tap logs only this room.
// The three dots are on the page of the room. After a log, Undo takes the place of the check until its
// time is up.

import { useId } from 'react'
import { TickIcon } from '../components/icons'
import { showsPoints } from '../points/pointsShown'
import { daysAgoText, makeTimeFormat } from '../time/time'
import { isJustCounted, pointsLabel } from './chorePoints'
import { lastHere, nameAndTimes, peopleOfToday } from './lastHereLog'
import LogButton, { EarnedPoints } from './LogButton'
import RowMessages from './RowMessages'
import RowSheet from './RowSheet'
import UndoButton from './UndoButton'
import { useChoreRow } from './useChoreRow'

// rooms: only this room. The rest: see ChoreRow.
export default function SmallChoreRow({ chore, rooms, ...listProps }) {
  const { user, onListChanged } = listProps
  const row = useChoreRow({
    ...listProps,
    chore,
    name: chore.name,
    hereRooms: rooms,
    isInAll: true,
  })
  const { choreName, isOfToday, refs, check, sheet, rowLog } = row
  const detailId = useId()

  return (
    <li ref={refs.row} className="@container">
      <div className="flex min-h-13 items-start gap-1 py-1">
        <div className="min-w-0 flex-1 pt-0.5">
          <span className="block font-marker text-[0.9375rem]/[1.25] font-bold break-words">
            {chore.name}
          </span>
          <span
            id={detailId}
            className="flex h-lh items-center gap-1 overflow-hidden text-sm whitespace-nowrap text-muted"
          >
            <Detail chore={chore} rooms={rooms} user={user} isOfToday={isOfToday} />
          </span>
        </div>
        <div className="small-check relative size-11 shrink-0">
          {rowLog.lastLog ? (
            <>
              <UndoButton
                ref={refs.check}
                choreName={choreName}
                countdownKey={rowLog.countdownKey}
                undoing={rowLog.undoing}
                disabled={rowLog.busy}
                onUndo={rowLog.undoOnCheck}
                onTimeUp={rowLog.forgetLastLog}
              />
              {check.log && <EarnedPoints log={check.log} />}
            </>
          ) : (
            <LogButton
              ref={refs.check}
              choreName={choreName}
              describedBy={detailId}
              opensSheet={check.opensSheet}
              sending={check.sending}
              disabled={rowLog.busy}
              log={null}
              onTap={check.handleTap}
            />
          )}
        </div>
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
        myLogs={row.myLogs}
        isOfToday={isOfToday}
        chore={chore}
        hereRooms={rooms}
        user={user}
        onListChanged={onListChanged}
      />
    </li>
  )
}

// "✓ You, 08:05", "✓ You 2×" or "✓ You, Linn" for today, else "1 pt, 3 days ago". A narrow row leaves the time out, and the
// points when it says when.
function Detail({ chore, rooms, user, isOfToday }) {
  const { timeZone } = user.household
  const last = lastHere(chore, rooms, isOfToday)
  if (last?.doneToday) {
    const people = peopleOfToday(chore, last.doneToday, user)
    const [{ doneAt }] = last.doneToday
    return (
      <>
        <span className="sr-only">done here today by</span>{' '}
        <span className="shrink-0 text-tick">
          <TickIcon />
        </span>
        <span className="truncate">{people.map(nameAndTimes).join(', ')}</span>
        {people.length === 1 && people[0].times <= 1 && (
          <span className="-ml-1 @max-[10rem]:hidden">
            , {makeTimeFormat(undefined, timeZone).format(new Date(doneAt))}
          </span>
        )}
      </>
    )
  }
  const when = last ? daysAgoText(last.lastDay[0].doneAt, timeZone) : null
  if (!showsPoints(user) || (when && isJustCounted(chore, 1))) {
    return (
      <span className="inline-block truncate first-letter:uppercase">{when ?? 'Never logged'}</span>
    )
  }
  const points = pointsLabel(chore, 1)
  if (!when) {
    return <span className="truncate">{points}</span>
  }
  return (
    <span className="truncate">
      <span className="@max-[10rem]:hidden">{points},</span>{' '}
      <span className="inline-block @max-[10rem]:first-letter:uppercase">{when}</span>
    </span>
  )
}
