// Admin: the form to edit an active chore, in the sheet on Chores. The
// fields save with one "Save", which closes the sheet. The names on its list
// change in the log sheet, with the pencil. Archive is on the chore's row.

import { useId, useState } from 'react'
import { changedFields } from '../api/changedFields'
import { apiRequest } from '../api/request'
import ErrorMessage from '../messages/ErrorMessage'
import { useTellIfGone } from '../messages/messages'
import ChoreFields, { MembersAddField } from './ChoreFields'
import { checkChore, choreBody, choreValues, totalText, usesOwnPoints } from './choreInput'

// The line under the points, or null when only the list has points.
function pointsHelp(values, hasOptions) {
  if (!usesOwnPoints(values, hasOptions)) {
    return null
  }
  if (hasOptions) {
    return 'For a log without a pick, and for each name without points of its own.'
  }
  return 'More work, more points: 1 for a quick job, 5 for a big one.'
}

// The names on the list with the points they get from the ones typed so far. A name
// under a kind with points of its own keeps those.
function optionsWithTyped(task, basePoints) {
  return task.options.map((option) => {
    const kind = task.options.find((other) => other.id === option.parentId)
    const followsChore = option.followsPoints && (!kind || kind.followsPoints)
    return followsChore ? { ...option, points: basePoints } : option
  })
}

// onSaved runs after "Save". onListChanged runs when the chore turns out to be gone.
export default function EditChoreForm({ task, categories, onSaved, onListChanged }) {
  const [values, setValues] = useState(() => choreValues(task))
  // What the API had when the form opened.
  const [before] = useState(() => choreBody(values, task.hasOptions))
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const tellIfGone = useTellIfGone()

  function changeValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const problem = checkChore(values, usesOwnPoints(values, task.hasOptions))
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setSending(true)
    const body = choreBody(values, task.hasOptions)
    try {
      await apiRequest(`/tasks/${task.id}`, { method: 'PATCH', body: changedFields(before, body) })
      onSaved(body.name)
    } catch (saveError) {
      setError({ text: saveError.message })
      tellIfGone(`Could not save ${body.name}.`, saveError)
      // Someone deleted the chore: the sheet says so when the list is here.
      if (saveError.status === 404) {
        onListChanged()
      }
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="mt-4 space-y-5">
      <ChoreFields
        values={values}
        onChange={changeValue}
        categories={categories}
        total={totalText(
          values,
          task.hasOptions ? optionsWithTyped(task, values.basePoints) : null,
        )}
        pointsHelp={pointsHelp(values, task.hasOptions)}
        errorField={error?.field}
        errorId={errorId}
      >
        {task.hasOptions && (
          <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
        )}
      </ChoreFields>
      <p className="text-muted">
        Changing points or priority also changes past logs.
        {task.hasOptions && ' To change a name on the list, tap "Log", then the pencil.'}
      </p>
      <ErrorMessage id={errorId} text={error?.text} />
      <button type="submit" aria-disabled={sending} className="button-primary">
        {sending ? 'Saving…' : 'Save'}
      </button>
    </form>
  )
}
