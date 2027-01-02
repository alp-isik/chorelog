// The log sheet of a row in the list (ChoreRow, SmallChoreRow), while it is open. row: from useChoreRow.
// The rest: see ChoreRow.
// correction: only from the dinner note, or null. The sheet then asks which dish of a kind your log of
// today gets: { log, kind, changing, onPick }. onPick(option) changes that log, as changeLog does.

import { isAdmin } from '../auth/roles'
import CorrectSheet from '../logsheet/CorrectSheet'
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

  const shared = {
    task,
    timeZone: user.group.timeZone,
    canEdit: isAdmin(user),
    myLogs,
    othersLogs: task.othersToday?.filter(row.isOfToday),
    undoing,
    onUndo: handleUndo,
    onListChanged,
    onClose: closeSheet,
  }

  if (correction) {
    return (
      <CorrectSheet
        {...shared}
        log={correction.log}
        kind={correction.kind}
        changing={sending || correction.changing}
        error={sending ? null : error?.text}
        onPick={handlePick}
      />
    )
  }

  return (
    <LogSheet
      {...shared}
      start={notLogged?.asLog}
      withFields={row.fromDots}
      hereRooms={hereRooms}
      sending={sending}
      error={sending ? null : (error?.text ?? notLogged?.text)}
      onLog={handleLog}
      onChangeLog={row.changeLog}
      onUndoLog={row.undo}
    />
  )
}
