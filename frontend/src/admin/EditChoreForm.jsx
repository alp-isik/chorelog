// Admin: the form to edit an active chore, in the sheet on Chores. The
// fields save with one "Save", which closes the sheet. The list to pick
// from saves one by one in its own part. Archive is on the chore's row.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import ChoreFields, { MembersAddField } from './ChoreFields'
import OptionsEditor from './OptionsEditor'
import { checkChore, choreBody, choreValues, totalText, usesOwnPoints } from './choreInput'

// The line under the points, or null when only the list has points.
function pointsHelp(values, hasOptions) {
  if (!usesOwnPoints(values, hasOptions)) {
    return null
  }
  if (hasOptions) {
    return 'For a log without a pick, and for a new name on the list.'
  }
  return 'More work, more points: 1 for a quick job, 5 for a big one.'
}

// onSaved runs after "Save". onListChanged runs after a change in the list.
export default function EditChoreForm({ task, categories, onSaved, onListChanged }) {
  const [values, setValues] = useState(() => choreValues(task))
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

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
      await apiRequest(`/tasks/${task.id}`, { method: 'PATCH', body })
      onSaved(body.name)
    } catch (saveError) {
      setError({ text: saveError.message })
      setSending(false)
    }
  }

  return (
    <>
      <form onSubmit={handleSave} className="mt-4 space-y-5">
        <ChoreFields
          values={values}
          onChange={changeValue}
          categories={categories}
          total={totalText(values, task.hasOptions ? task.options : null)}
          pointsHelp={pointsHelp(values, task.hasOptions)}
          errorField={error?.field}
          errorId={errorId}
        >
          {task.hasOptions && (
            <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
          )}
        </ChoreFields>
        <p className="text-muted">Changing points or priority also changes past logs.</p>
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Saving…' : 'Save'}
        </button>
      </form>

      {task.hasOptions && <OptionsEditor task={task} onChanged={onListChanged} />}
    </>
  )
}
