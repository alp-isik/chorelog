// The logs of today on top of the log sheet: the ones of the others, and your own with Undo. After a tap on
// a kind of dinner, your own is only the log of that tap (useKindLog).

import { useState } from 'react'
import LoggedToday, { OthersToday } from './LoggedToday'

// othersLogs, myLogs, hereRooms, undoing, onUndo: see LogSheet. kindLog: what useKindLog returns, or
// nothing in a sheet that logs no kinds. showsKindLog: that log is saved or on its way. onUndoKindLog takes it back.
export default function SheetLogs({
  task,
  timeZone,
  othersLogs,
  myLogs,
  hereRooms = null,
  kindLog = null,
  showsKindLog = false,
  busy,
  undoing,
  onUndo,
  onUndoKindLog,
}) {
  // Which one of myLogs Undo takes back.
  const [undoneId, setUndoneId] = useState(null)
  const isHere = (log) =>
    !hereRooms || log.rooms?.some(({ id }) => hereRooms.some((room) => room.id === id))

  function handleUndo(log) {
    setUndoneId(log.id)
    onUndo(log)
  }

  return (
    <>
      <OthersToday logs={othersLogs.filter(isHere)} task={task} timeZone={timeZone} />
      {showsKindLog && (
        <LoggedToday
          log={kindLog.log}
          savingName={kindLog.wish.option?.label ?? 'it'}
          task={task}
          timeZone={timeZone}
          busy={busy || kindLog.isSaving}
          undoing={undoing}
          onUndo={onUndoKindLog}
        />
      )}
      {!kindLog?.wish &&
        myLogs
          .filter(isHere)
          .map((log) => (
            <LoggedToday
              key={log.id}
              log={log}
              task={task}
              timeZone={timeZone}
              busy={busy}
              undoing={undoing && undoneId === log.id}
              onUndo={() => handleUndo(log)}
            />
          ))}
    </>
  )
}
