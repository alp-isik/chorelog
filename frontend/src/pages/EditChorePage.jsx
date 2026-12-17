// Admin: edit an active chore. The fields save with one "Save". The
// options save one by one in their own part. There is no API route for
// one chore, so the page loads the list and picks it by id.

import { useId, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { apiRequest } from '../api'
import ChoreFields from '../admin/ChoreFields'
import OptionsEditor from '../admin/OptionsEditor'
import { checkChore, choreBody, choreValues } from '../admin/choreInput'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import ErrorMessage from '../components/ErrorMessage'
import LoadFailed from '../components/LoadFailed'
import StatusMessage from '../components/StatusMessage'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function EditChorePage() {
  const { id } = useParams()
  const heading = usePageTitle('Edit chore')
  const tasks = useFetch('/tasks')
  const categories = useFetch('/categories')
  const task = tasks.data?.tasks.find((candidate) => candidate.id === Number(id))

  function content() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (tasks.loading || categories.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    if (!task) {
      return <p className="mt-6 text-lg">Not here. It may be archived.</p>
    }
    return (
      <>
        {categories.error && (
          <LoadFailed
            title="The categories did not load, so the category can't be changed now."
            error={categories.error}
            onRetry={categories.reload}
          />
        )}
        <EditChoreForm
          task={task}
          categories={categories.data?.categories ?? []}
          onSaved={tasks.reload}
        />
      </>
    )
  }

  // The heading is always on the page, so it can take the focus.
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="chore-clipboard" className="mx-auto" />
        </div>
      </AppHeader>
      <h1 ref={heading} tabIndex={-1} className="mt-1 font-marker text-4xl font-bold break-words">
        {task?.name ?? 'Edit chore'}
      </h1>
      {content()}
    </main>
  )
}

function EditChoreForm({ task, categories, onSaved }) {
  const navigate = useNavigate()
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

  async function handleArchive() {
    setError(null)
    try {
      await apiRequest(`/tasks/${task.id}/archive`, { method: 'PATCH' })
      navigate('/admin', { state: { archived: task.name } })
    } catch (archiveError) {
      setError({ text: archiveError.message })
    }
  }

  return (
    <>
      <form onSubmit={handleSave} className="mt-6 space-y-5">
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

      <section className="mt-12">
        <h2 className="font-marker text-2xl font-bold">Archive</h2>
        <p className="text-muted">
          An archived chore can't be logged. Its past logs keep their points, and you can bring it
          back from Manage.
        </p>
        <button type="button" onClick={handleArchive} className="button-outline mt-3">
          Archive chore
        </button>
      </section>
    </>
  )
}
