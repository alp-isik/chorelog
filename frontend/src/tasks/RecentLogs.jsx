// What the household logged in the last 7 days, newest chore first.
// For 24 hours after a log was typed in, its maker can undo it in one tap,
// and an admin can remove someone else's log after a confirm. The API
// checks the same rules.

import { useRef, useState } from 'react'
import { apiRequest } from '../api'
import { isAdmin } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { earnedLabel } from './points'
import { formatLogTime } from './time'

const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000

function isRecent(log) {
  return Date.now() - new Date(log.createdAt).getTime() < UNDO_WINDOW_MS
}

export default function RecentLogs({ logs, user, onUndone }) {
  const [error, setError] = useState(null)
  const [undoingId, setUndoingId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const removeButtons = useRef({})

  async function deleteLog(log) {
    setError(null)
    setUndoingId(log.id)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      setConfirmId(null)
      onUndone(log)
    } catch (undoError) {
      setError(undoError.message)
    }
    setUndoingId(null)
  }

  function handleUndo(log) {
    if (undoingId === log.id) {
      return
    }
    deleteLog(log)
  }

  // Back to the Remove button that opened the confirm.
  function cancelRemove(log) {
    setConfirmId(null)
    removeButtons.current[log.id].focus()
  }

  if (logs.length === 0) {
    return <p className="mt-4 text-lg text-muted">Nothing logged in the last 7 days.</p>
  }

  return (
    <>
      <ErrorMessage text={error} className="mt-4" />
      <ul className="mt-4 divide-y-2 divide-ink/15">
        {logs.map((log) => {
          const isMine = log.user.id === user.id
          const canRemove = !isMine && isAdmin(user) && isRecent(log)
          return (
            <li key={log.id} className="py-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-marker break-words">
                    <span className="font-bold">{log.user.username}</span> {log.task.name}
                    {log.option && `: ${log.option.label}`}
                    {log.quantity > 1 && ` ×${log.quantity}`}
                  </p>
                  <p className="text-muted">
                    {formatLogTime(log.completedAt)}
                    {earnedLabel(log.pointsEarned) && `, ${earnedLabel(log.pointsEarned)}`}
                  </p>
                  {log.comment && (
                    <p className="mt-1 break-words text-muted italic">{log.comment}</p>
                  )}
                </div>
                {isMine && isRecent(log) && (
                  <button
                    type="button"
                    onClick={() => handleUndo(log)}
                    aria-disabled={undoingId === log.id}
                    aria-label={`Undo ${log.task.name} by ${log.user.username}`}
                    className="button-outline"
                  >
                    Undo
                  </button>
                )}
                {canRemove && (
                  <button
                    ref={(button) => {
                      removeButtons.current[log.id] = button
                    }}
                    type="button"
                    onClick={() => setConfirmId(log.id)}
                    aria-expanded={confirmId === log.id}
                    aria-label={`Remove ${log.task.name} by ${log.user.username}`}
                    className="button-danger"
                  >
                    Remove
                  </button>
                )}
              </div>
              {confirmId === log.id && (
                <ConfirmStep
                  confirmLabel="Remove"
                  danger
                  onConfirm={() => deleteLog(log)}
                  onCancel={() => cancelRemove(log)}
                >
                  {`Remove ${log.user.username}'s ${log.task.name}? They lose ${log.pointsEarned} pts.`}
                </ConfirmStep>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
