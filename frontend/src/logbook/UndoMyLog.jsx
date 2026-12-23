// Your last log of today on the page of its chore, with Undo in one tap, like in the log
// sheet. An older log is removed with the pencil by the logs.

import { useState } from 'react'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import LoggedToday from '../logsheet/LoggedToday'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages, useTellIfGone } from '../messages/messages'
import { removedText } from './logMessages'

// log: one of useLogPages. onGone runs when the log is not there any more.
export default function UndoMyLog({ log, timeZone, onGone }) {
  const [undoing, setUndoing] = useState(false)
  const [error, setError] = useActionError()
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()

  async function undo() {
    if (undoing) {
      return
    }
    setError(null)
    setUndoing(true)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      showBriefly(removedText(log))
      onGone()
    } catch (undoError) {
      // Someone took it back already.
      if (undoError.status === 404) {
        showBriefly(undoError.message)
        onGone()
        return
      }
      setError(actionError(undoError))
      setUndoing(false)
      tellIfGone(`Could not undo ${log.task.name}.`, undoError)
    }
  }

  return (
    <div className="relative mt-3">
      <LoggedToday
        log={log}
        choreName={log.task.name}
        timeZone={timeZone}
        busy={undoing}
        undoing={undoing}
        onUndo={undo}
      />
      <ErrorMessage text={error?.text} />
    </div>
  )
}
