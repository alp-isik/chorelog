// The form under a chore with no options, to log it with more than one tap:
// the amount, a note, and "now" or an earlier time. A chore with options
// opens LogSheet instead.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody, useLogDetails } from './logInput'
import { earnedLabel, pointsFor } from './points'

export default function LogPanel({ task, onLogged }) {
  const [details, changeDetails] = useLogDetails()
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

  let submitLabel = 'Log it'
  const earned = earnedLabel(pointsFor(task, null, details.quantity))
  if (sending) {
    submitLabel = 'Logging…'
  } else if (earned) {
    submitLabel = `Log it, ${earned}`
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const problem = checkDetails(task, details)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, {
        method: 'POST',
        body: detailsBody(details),
      })
      onLogged(data.completion)
    } catch (logError) {
      setError({ text: logError.message })
      setSending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 space-y-5 rounded-lg border-2 border-ink bg-paper p-4"
    >
      <LogDetails
        task={task}
        details={details}
        onChange={changeDetails}
        errorField={error?.field}
        errorId={errorId}
      />
      <ErrorMessage id={errorId} text={error?.text} />
      <button type="submit" aria-disabled={sending} className="button-primary">
        {submitLabel}
      </button>
    </form>
  )
}
