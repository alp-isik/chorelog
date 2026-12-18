// The sheet with the form of a chore with no options: the amount, a note,
// and today or an earlier day. The "⋯" button of a chore opens it, and the
// Log button of a chore that needs a note. ChoreRow sends the log and closes
// the sheet. A chore with options opens LogSheet instead.

import { useId, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import Sheet from '../components/Sheet'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody, useLogDetails } from './logInput'
import { earnedLabel, pointsFor } from './points'

// error: the API's answer to the last log, from ChoreRow. onLog(body) sends
// the log.
export default function LogFormSheet({ task, timeZone, sending, error, onLog, onClose }) {
  const [details, changeDetails] = useLogDetails()
  const [problem, setProblem] = useState(null)
  const errorId = useId()

  let submitLabel = 'Log it'
  const earned = earnedLabel(pointsFor(task, null, details.quantity))
  if (sending) {
    submitLabel = 'Logging…'
  } else if (earned) {
    submitLabel = `Log it, ${earned}`
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const found = checkDetails(task, details, timeZone)
    setProblem(found)
    if (!found) {
      onLog(detailsBody(details, timeZone))
    }
  }

  return (
    <Sheet title={task.name} onClose={onClose} pauseTaps>
      <form onSubmit={handleSubmit} className="mt-4 space-y-5">
        <LogDetails
          task={task}
          timeZone={timeZone}
          details={details}
          onChange={changeDetails}
          errorField={problem?.field}
          errorId={errorId}
        />
        <ErrorMessage id={errorId} text={problem?.text ?? error} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {submitLabel}
        </button>
      </form>
    </Sheet>
  )
}
