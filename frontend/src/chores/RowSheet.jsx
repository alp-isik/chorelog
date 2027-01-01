// The log sheet of a row in the list (ChoreRow, SmallChoreRow), while it is open. row: from useChoreRow.
// The rest: see ChoreRow.
// correction: only from the dinner note, or null. The sheet then asks which dish of a kind your log of
// today gets: { log, kind, changing, onPick }. onPick(option) changes that log, as changeLog does.

import { isAdmin } from '../auth/roles'
import LogSheet from '../logsheet/LogSheet'
import { pointsOfListedLog } from './chorePoints'

export default function RowSheet({ row, task, hereRooms, user, correction = null, onListChanged }) {
  const { sending, undoing, error, notLogged, myLogs, closeSheet, closeSheetWhenDone } = row
  if (!row.sheetOpen) {
    return null
  }

  async function handleLog(body, { staysOpen = false } = {}) {
    const answer = await row.logNow(body, { staysOpen })
    if (answer && !staysOpen) {
      closeSheetWhenDone()
    }
    return answer
  }

  async function handlePick(option) {
    const answer = await correction.onPick(option)
    if (answer?.completion) {
      closeSheetWhenDone()
    }
  }

  // log: one of myLogs.
  async function handleUndo(log) {
    if (await row.undo({ ...log, task, pointsEarned: pointsOfListedLog(task, log) })) {
      closeSheetWhenDone()
    }
  }

  return (
    <LogSheet
      task={task}
      timeZone={user.group.timeZone}
      start={correction ? { ...correction.log, option: correction.kind } : notLogged?.asLog}
      withFields={row.fromDots}
      canEdit={isAdmin(user)}
      hereRooms={hereRooms}
      sending={sending || correction?.changing}
      error={sending ? null : (error?.text ?? (correction ? null : notLogged?.text))}
      onLog={handleLog}
      onCorrect={correction && handlePick}
      onChangeLog={row.changeLog}
      onUndoLog={row.undo}
      myLogs={myLogs}
      othersLogs={task.othersToday?.filter(row.isOfToday)}
      undoing={undoing}
      onUndo={handleUndo}
      onListChanged={onListChanged}
      onClose={closeSheet}
    />
  )
}
