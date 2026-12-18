// Admin: the form to edit an active chore, in the sheet on Chores. The
// fields save with one "Save". The options save one by one in their own
// part. Archive is on the chore's row.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import StatusMessage from '../components/StatusMessage'
import ChoreFields from './ChoreFields'
import OptionsEditor from './OptionsEditor'
import { checkChore, choreBody, choreValues } from './choreInput'

export default function EditChoreForm({ task, categories, onSaved }) {
  const [values, setValues] = useState(() => choreValues(task))
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

  function changeValue(field, value) {
    setMessage(null)
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const problem = checkChore(values, task.hasOptions)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setSending(true)
    try {
      await apiRequest(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: choreBody(values, task.hasOptions),
      })
      setMessage('Saved.')
      onSaved()
    } catch (saveError) {
      setError({ text: saveError.message })
    }
    setSending(false)
  }

  return (
    <>
      <form onSubmit={handleSave} className="mt-4 space-y-5">
        <ChoreFields
          values={values}
          onChange={changeValue}
          categories={categories}
          hasOptions={task.hasOptions}
          errorField={error?.field}
          errorId={errorId}
        />
        <p className="text-muted">Changing points or priority also changes past logs.</p>
        <StatusMessage text={message} />
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Saving…' : 'Save'}
        </button>
      </form>

      {task.hasOptions && <OptionsEditor task={task} onChanged={onSaved} />}
    </>
  )
}
