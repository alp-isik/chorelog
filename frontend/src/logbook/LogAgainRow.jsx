// The place of your own log that was removed just now, with "Log it again": only its day
// has a form (DayForm). The button opens the log sheet with what the log had, so one more tap logs
// it, and before that anything can be changed.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { isNoAnswer } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { isAdmin } from '../auth/roles'
import { useNotLogged } from '../chores/notLogged'
import { isOtherHome, sendLog } from '../chores/sendLog'
import LogSheet from '../logsheet/LogSheet'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages, useTellIfGone } from '../messages/messages'
import { useHome } from '../rooms/useHome'
import { loggedName, loggedText } from './logMessages'

// ref: the row, which can take the focus. log: the removed one. chore: its chore, as the list of
// chores has it. onLogged gets the new log. onFailed loads the logs and the chores again.
// onListChanged loads only the chores.
export default function LogAgainRow({ ref, log, chore, user, onLogged, onFailed, onListChanged }) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [error, setError] = useActionError()
  const { showBriefly, showProblem } = useMessages()
  const tellIfGone = useTellIfGone()
  const home = useHome()
  // Your log of this chore that is on its way or got no answer, or null: it goes first.
  const notLogged = useNotLogged(user, chore, { sheetOpen, onSaved: handleLogged })
  const sending = notLogged?.isOnItsWay === true
  const errorText = error?.text ?? notLogged?.text

  function openSheet() {
    if (sending) {
      return
    }
    setError(null)
    setSheetOpen(true)
  }

  function closeSheet() {
    setSheetOpen(false)
    setError(null)
  }

  function handleLogged(answer) {
    flushSync(closeSheet)
    showBriefly(loggedText(answer, user, home))
    onLogged(answer.log)
  }

  async function logAgain(body) {
    if (sending) {
      return
    }
    setError(null)
    try {
      handleLogged(await sendLog(user, chore, body))
    } catch (logError) {
      if (logError.status === 404) {
        // Gone: this row goes away with the next list of chores.
        closeSheet()
        showProblem(`Could not log ${chore.name}. ${logError.message}`)
      } else {
        // With no answer, the row says "Not logged", as on Chores.
        if (!isNoAnswer(logError)) {
          setError(actionError(logError))
        }
        if (isOtherHome(logError)) {
          home.reload()
        }
        tellIfGone(`Could not log ${chore.name}.`, logError)
      }
      onFailed()
    }
  }

  return (
    <li ref={ref} tabIndex={-1} className="flex flex-wrap items-center gap-x-3 py-3">
      <p className="min-w-0 flex-1 basis-32 break-words text-muted">
        Removed {loggedName(log, home)}
      </p>
      <button
        type="button"
        onClick={openSheet}
        aria-disabled={sending}
        aria-haspopup="dialog"
        className="button-text"
      >
        Log it again
      </button>
      <div className="relative basis-full">
        {/* An open sheet shows the error itself. */}
        <ErrorMessage text={sheetOpen || sending ? null : errorText} />
      </div>
      {sheetOpen && (
        <LogSheet
          chore={chore}
          timeZone={user.household.timeZone}
          start={notLogged?.asLog ?? log}
          canEdit={isAdmin(user)}
          sending={sending}
          error={sending ? null : errorText}
          onLog={logAgain}
          undoing={false}
          onListChanged={onListChanged}
          onClose={closeSheet}
        />
      )}
    </li>
  )
}
