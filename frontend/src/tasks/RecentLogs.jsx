// What the household logged in the last 7 days, newest chore first.
// Undo shows for 24 hours after a log was typed in: on your own logs, or
// on every log for an admin. The API checks the same rules.

import { useState } from 'react'
import { apiRequest } from '../api'
import { isAdmin } from '../auth/roles'
import { formatLogTime } from './time'

const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000

function canUndo(log, user) {
  const isRecent = Date.now() - new Date(log.createdAt).getTime() < UNDO_WINDOW_MS
  if (!isRecent) {
    return false
  }
  if (log.user.id === user.id || isAdmin(user)) {
    return true
  }
  return false
}

export default function RecentLogs({ logs, user, onUndone }) {
  const [error, setError] = useState(null)
  const [undoingId, setUndoingId] = useState(null)

  async function handleUndo(log) {
    setError(null)
    setUndoingId(log.id)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      onUndone()
    } catch (undoError) {
      setError(undoError.message)
    }
    setUndoingId(null)
  }

  if (logs.length === 0) {
    return <p className="mt-4 text-lg text-muted">Nothing logged in the last 7 days.</p>
  }

  return (
    <>
      {error && (
        <p role="alert" className="mt-4 font-bold text-danger">
          {error}
        </p>
      )}
      <ul className="mt-4 divide-y-2 divide-ink/15">
        {logs.map((log) => (
          <li key={log.id} className="flex items-start gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-marker">
                <span className="font-bold">{log.user.username}</span> {log.task.name}
                {log.option && `: ${log.option.label}`}
                {log.quantity > 1 && ` x${log.quantity}`}
              </p>
              <p className="text-muted">
                {formatLogTime(log.completedAt)}, +{log.pointsEarned} pts
              </p>
              {log.comment && <p className="mt-1 text-muted italic">{log.comment}</p>}
            </div>
            {canUndo(log, user) && (
              <button
                type="button"
                onClick={() => handleUndo(log)}
                disabled={undoingId === log.id}
                aria-label={`Undo ${log.task.name} by ${log.user.username}`}
                className="button-outline"
              >
                Undo
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
