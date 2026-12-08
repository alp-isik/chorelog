// The household's chores, grouped by category. With 2 or more groups, a
// row of room buttons on top shows one room at a time, or all of them. The
// pick is not saved. A tap on a simple chore's row logs 1, now. Its side button opens the log panel for an amount, an
// earlier time or a note. A chore with options or a required note has no
// default, so a tap on its row opens the panel.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import { groupByCategory } from './groupByCategory'
import LogPanel from './LogPanel'
import { pointsLabel } from './points'

// emptyMessage: what to show when there are no chores, text or a link.
export default function ChoreList({ tasks, emptyMessage, onLogged }) {
  // The id of the picked group, or 'all'.
  const [room, setRoom] = useState('all')

  if (tasks.length === 0) {
    return <div className="mt-4 text-lg text-muted">{emptyMessage}</div>
  }

  const groups = groupByCategory(tasks)
  // With no categories at all, an "Other" heading says nothing.
  const showHeadings = groups.length > 1 || groups[0].id !== 'none'
  // A picked room that is gone after a reload shows all of them again.
  const picked = groups.find((group) => group.id === room)
  const shownGroups = picked ? [picked] : groups

  return (
    <div className="mt-4 space-y-8">
      {groups.length > 1 && (
        <RoomButtons groups={groups} picked={picked?.id ?? 'all'} onPick={setRoom} />
      )}
      {shownGroups.map((group) => (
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

function RoomButtons({ groups, picked, onPick }) {
  const rooms = [{ id: 'all', name: 'All' }, ...groups]

  return (
    // min-w-0: a fieldset is as wide as its content by default, so the row
    // would widen the page instead of scrolling.
    <fieldset className="min-w-0">
      <legend className="sr-only">Show chores for</legend>
      {/* One row that scrolls sideways when the rooms don't fit. */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1">
        {rooms.map((room) => (
          <label key={room.id} className="choice shrink-0 whitespace-nowrap">
            <input
              type="radio"
              name="room"
              checked={picked === room.id}
              onChange={() => onPick(room.id)}
              className="sr-only"
            />
            {room.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function ChoreRow({ task, onLogged }) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const needsPanel = task.hasOptions || task.requiresComment
  const pointsId = useId()

  async function handleRowTap() {
    if (needsPanel) {
      setPanelOpen((open) => !open)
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
      {/* Two buttons side by side, not one inside the other: screen
          readers and keyboards can't use a button inside a button. */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleRowTap}
          disabled={sending}
          aria-label={`Log ${task.name}`}
          aria-describedby={pointsId}
          aria-expanded={needsPanel ? panelOpen : undefined}
          className="-ml-3 flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-2 pl-3 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{task.name}</span>
            <span id={pointsId} className="block text-muted">
              {pointsLabel(task)}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="rounded-lg bg-marker px-4 py-2 font-bold text-on-marker"
          >
            Log
          </span>
        </button>
        {!needsPanel && (
          <button
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            aria-label={`More for ${task.name}`}
            aria-expanded={panelOpen}
            className="button-outline size-11 px-0 text-xl leading-none"
          >
            ⋯
          </button>
        )}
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
