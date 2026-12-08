// Admin: edit an active chore. The fields save with one "Save". The
// options save one by one in their own part. There is no API route for
// one chore, so the page loads the list and picks it by id.

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { apiRequest } from '../api'
import ChoreFields from '../admin/ChoreFields'
import OptionsEditor from '../admin/OptionsEditor'
import { checkChore, choreBody, choreValues } from '../admin/choreInput'
import AppHeader from '../components/AppHeader'
import { useFetch } from '../useFetch'

export default function EditChorePage() {
  const { id } = useParams()
  const tasks = useFetch('/tasks')
  const categories = useFetch('/categories')

  function content() {
    if (tasks.error) {
      return (
        <p role="alert" className="mt-6 font-bold text-danger">
          {tasks.error.message}
        </p>
      )
    }
    if (tasks.loading || categories.loading) {
      return <p className="mt-6 text-muted">Loading...</p>
    }
    const task = tasks.data.tasks.find((candidate) => candidate.id === Number(id))
    if (!task) {
      return <p className="mt-6 text-lg">Not here. It may be archived.</p>
    }
    return (
      <EditChoreForm
        task={task}
        categories={categories.data?.categories ?? []}
        onSaved={tasks.reload}
      />
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-12">
      <AppHeader />
      <Link to="/admin" className="text-link mt-8 inline-block">
        Back to Manage
      </Link>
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

  function changeValue(field, value) {
    setMessage(null)
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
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
      setError(saveError.message)
    }
    setSending(false)
  }

  async function handleArchive() {
    setError(null)
    try {
      await apiRequest(`/tasks/${task.id}/archive`, { method: 'PATCH' })
      navigate('/admin')
    } catch (archiveError) {
      setError(archiveError.message)
    }
  }

  return (
    <>
      <h1 className="mt-2 font-marker text-4xl font-bold">{task.name}</h1>

      <form onSubmit={handleSave} className="mt-6 space-y-5">
        <ChoreFields
          values={values}
          onChange={changeValue}
          categories={categories}
          hasOptions={task.hasOptions}
        />
        <p className="text-muted">Changing points or priority also changes past logs.</p>
        {message && (
          <p role="status" className="font-bold">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="button-primary">
          {sending ? 'Saving...' : 'Save'}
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
