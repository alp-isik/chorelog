// The sheet that asks which dish your dinner of today was, from the dinner note (DinnerNote). It opens
// on the kind that was clicked. A tap on a dish, or "Just pasta", puts that name on the log that is
// there, and never makes a second one. So it has no fields for a day, an amount or a note: those of
// the log stay. The part that opens the sheet changes the log and closes it.

import { useState } from 'react'
import { ofOneRoom } from '../chores/chorePoints'
import { detailsOfLog, pickedDayText } from './logInput'
import { nameOfKind } from './nameOrder'
import PickLine from './PickLine'
import SheetLogs from './SheetLogs'
import SheetWithNames from './SheetWithNames'
import { buttonText } from './sheetWords'
import { useNameList } from './useNameList'
import { useWhere } from './useWhere'

// log: the one to correct. kind: the one that was clicked. canEdit: an admin. changing: a pick is on
// its way. error: the API's answer to the last pick. onPick(option): the name for the log. myLogs,
// othersLogs, undoing, onUndo, onListChanged: see LogSheet.
export default function CorrectSheet({
  task: chore,
  timeZone,
  log,
  kind: startKind,
  canEdit,
  changing,
  error,
  onPick,
  myLogs,
  othersLogs = [],
  undoing,
  onUndo,
  onListChanged,
  onClose,
}) {
  const where = useWhere(chore, log, null)
  const task = where.roomCount > 0 ? ofOneRoom(chore) : chore
  // The amount and the day that the log had when the sheet opened.
  const [details] = useState(() => detailsOfLog(log, timeZone))
  const { quantity } = details
  const dayText = pickedDayText(details, timeZone)
  const list = useNameList(task, {
    // Also where everyone may add names: a new one comes with a log, and this sheet makes none.
    isFixed: true,
    startId: startKind.id,
    isBusy: undoing || changing,
    onListChanged,
  })
  const { kind, editing, busy } = list
  const isHeld = busy || where.isWaiting
  const buttonName = nameOfKind(kind)

  function pick(option) {
    if (!busy) {
      onPick(option)
    }
  }

  const button = buttonName && (editing || !list.isNewTyped) && (
    <button
      type="button"
      onClick={() => pick(buttonName)}
      aria-disabled={isHeld}
      inert={editing}
      className="button-primary min-h-12 inert:opacity-40"
    >
      {changing ? 'Changing…' : buttonText(task, buttonName, { dayText })}
    </button>
  )

  return (
    <SheetWithNames
      chore={chore}
      task={task}
      timeZone={timeZone}
      list={list}
      quantity={quantity}
      roomCount={where.roomCount}
      hasPencil={canEdit}
      isHeld={isHeld}
      error={error}
      line={
        <PickLine task={task} list={list} where={where} quantity={quantity} dayText={dayText} />
      }
      footer={button}
      onPick={pick}
      onListChanged={onListChanged}
      onClose={onClose}
    >
      <div inert={editing} className="inert:opacity-40">
        {where.onlyRoomName && <p className="font-bold break-words">{where.onlyRoomName}</p>}
        <SheetLogs
          task={task}
          timeZone={timeZone}
          othersLogs={othersLogs}
          myLogs={myLogs}
          busy={busy}
          undoing={undoing}
          onUndo={onUndo}
        />
      </div>
    </SheetWithNames>
  )
}
