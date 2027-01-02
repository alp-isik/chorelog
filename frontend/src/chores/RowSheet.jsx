// The log sheet of a row of a chore (ChoreRow, SmallChoreRow) or of the dinner note, while it is open.

import { isAdmin } from '../auth/roles'
import LogSheet from '../logsheet/LogSheet'
import { pointsOfListedLog } from './chorePoints'

// sheet, rowLog, myLogs, isOfToday: from useChoreRow. The rest: see ChoreRow.
// correction: only from the dinner note, or null. The sheet then asks which dish of a kind your log of
// today gets: { log, kind, changing, onPick }. onPick(option) changes that log, as changeLog does.
export default function RowSheet({
  sheet,
  rowLog,
  myLogs,
  isOfToday,
  task,
  hereRooms,
  user,
  correction = null,
  onListChanged,
}) {
  const { notLogged, sending, undoing, error, logNow, changeLog, undo } = rowLog
  if (!sheet.isOpen) {
    return null
  }

  async function handleLog(body, { staysOpen = false } = {}) {
    const answer = await logNow(body, { staysOpen })
    if (answer && !staysOpen) {
      sheet.closeWhenDone()
    }
    return answer
  }

  async function handlePick(option) {
    const answer = await correction.onPick(option)
    if (answer?.completion) {
      sheet.closeWhenDone()
    }
  }

  // log: one of myLogs.
  async function handleUndo(log) {
    if (await undo({ ...log, task, pointsEarned: pointsOfListedLog(task, log) })) {
      sheet.closeWhenDone()
    }
  }

  return (
    <LogSheet
      task={task}
      timeZone={user.group.timeZone}
      start={correction ? { ...correction.log, option: correction.kind } : notLogged?.asLog}
      withFields={sheet.withFields}
      canEdit={isAdmin(user)}
      hereRooms={hereRooms}
      sending={sending || correction?.changing}
      error={sending ? null : (error?.text ?? (correction ? null : notLogged?.text))}
      onLog={handleLog}
      onCorrect={correction && handlePick}
      onChangeLog={changeLog}
      onUndoLog={undo}
      myLogs={myLogs}
      othersLogs={task.othersToday?.filter(isOfToday)}
      undoing={undoing}
      onUndo={handleUndo}
      onListChanged={onListChanged}
      onClose={sheet.close}
    />
  )
}
