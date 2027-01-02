// The log sheet of a row of a chore (ChoreRow, SmallChoreRow) or of the dinner note, while it is open.

import { isAdmin } from '../auth/roles'
import CorrectSheet from '../logsheet/CorrectSheet'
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
  chore,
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
    if (answer?.log) {
      sheet.closeWhenDone()
    }
  }

  // log: one of myLogs.
  async function handleUndo(log) {
    if (await undo({ ...log, chore, pointsEarned: pointsOfListedLog(chore, log) })) {
      sheet.closeWhenDone()
    }
  }

  const shared = {
    chore,
    timeZone: user.household.timeZone,
    canEdit: isAdmin(user),
    myLogs,
    othersLogs: chore.othersToday?.filter(isOfToday),
    undoing,
    onUndo: handleUndo,
    onListChanged,
    onClose: sheet.close,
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
      withFields={sheet.withFields}
      hereRooms={hereRooms}
      sending={sending}
      error={sending ? null : (error?.text ?? notLogged?.text)}
      onLog={handleLog}
      onChangeLog={changeLog}
      onUndoLog={undo}
    />
  )
}
