// The household's chores, grouped by category. "Log" on a simple chore
// logs 1 right away. A chore with options or a required note opens the
// log panel, and so does a tap on any chore's name.

import { useState } from 'react'
import { apiRequest } from '../api'
import LogPanel from './LogPanel'
import { pointsLabel } from './points'

// [{ id, name, tasks }]. The API sorts by category name; tasks with no
// category go last, under "Other".
function groupByCategory(tasks) {
  const groups = []
  const other = { id: 'none', name: 'Other', tasks: [] }

  for (const task of tasks) {
    if (!task.category) {
      other.tasks.push(task)
      continue
    }
    let group = groups.find((existing) => existing.id === task.category.id)
    if (!group) {
      group = { id: task.category.id, name: task.category.name, tasks: [] }
      groups.push(group)
    }
    group.tasks.push(task)
  }

  if (other.tasks.length > 0) {
    groups.push(other)
  }
  return groups
}

export default function ChoreList({ tasks, emptyMessage, onLogged }) {
  if (tasks.length === 0) {
    return <p className="mt-4 text-lg text-muted">{emptyMessage}</p>
  }

  const groups = groupByCategory(tasks)
  // With no categories at all, an "Other" heading says nothing.
  const showHeadings = groups.length > 1 || groups[0].id !== 'none'

  return (
    <div className="mt-4 space-y-8">
      {groups.map((group) => (
        <section key={group.id}>
          {showHeadings && <h3 className="font-marker text-xl font-bold">{group.name}</h3>}
          <ul className="mt-2 divide-y-2 divide-ink/15">
            {group.tasks.map((task) => (
              <ChoreRow key={task.id} task={task} onLogged={onLogged} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ChoreRow({ task, onLogged }) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const needsPanel = task.hasOptions || task.requiresComment

  async function handleQuickLog() {
    if (needsPanel) {
      setPanelOpen(true)
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body: {} })
      onLogged(data.completion)
    } catch (logError) {
      setError(logError.message)
    }
    setSending(false)
  }

  function handlePanelLogged(completion) {
    setPanelOpen(false)
    onLogged(completion)
  }

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((open) => !open)}
          className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
        >
          <span className="block text-lg font-bold">{task.name}</span>
          <span className="block text-muted">{pointsLabel(task)}</span>
        </button>
        <button
          type="button"
          onClick={handleQuickLog}
          disabled={sending}
          aria-label={`Log ${task.name}`}
          className="button-small"
        >
          Log
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 font-bold text-danger">
          {error}
        </p>
      )}
      {panelOpen && <LogPanel task={task} onLogged={handlePanelLogged} />}
    </li>
  )
}
