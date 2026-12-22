// Admin: the form to edit an active chore, in the sheet on Chores. The
// fields save with one "Save", which closes the sheet. The names on its list
// change in the log sheet, with the pencil. Archive is on the chore's row.

import { useId, useState } from 'react'
import { changedFields } from '../api/changedFields'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import ErrorMessage from '../messages/ErrorMessage'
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
  return 'More work, more points: 1 for a quick job, 5 for a big one, 0 to only count it.'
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
  const { error, setError, saving, save } = useSave()
  const errorId = useId()

  function changeValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function handleSave(event) {
    event.preventDefault()
    const problem = checkChore(values, usesOwnPoints(values, task.hasOptions))
    if (problem) {
      setError(problem)
      return
    }

    const body = choreBody(values, task.hasOptions)
    save(async () => {
      try {
        await apiRequest(`/tasks/${task.id}`, {
          method: 'PATCH',
          body: changedFields(before, body),
        })
      } catch (failed) {
        // Someone deleted the chore: the sheet says so when the list is here.
        if (failed.status === 404) {
          onListChanged()
        }
        throw failed
      }
      onSaved(body.name)
    }, `Could not save ${body.name}.`)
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
        {task.hasOptions && ' To change a name on the list, tap its check, then the pencil.'}
      </p>
      <ErrorMessage id={errorId} text={error?.text} />
      <button type="submit" aria-disabled={saving} className="button-primary">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  )
}
