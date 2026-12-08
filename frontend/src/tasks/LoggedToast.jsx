// The message at the bottom after a log: "Logged Dishes, +6 pts", with
// Undo, the quickest fix for a wrong tap.

import { useState } from 'react'
import { apiRequest } from '../api'

export default function LoggedToast({ completion, onUndone }) {
  const [error, setError] = useState(null)
  const [undoing, setUndoing] = useState(false)

  async function handleUndo() {
    setError(null)
    setUndoing(true)
    try {
      await apiRequest(`/completions/${completion.id}`, { method: 'DELETE' })
      onUndone()
    } catch (undoError) {
      setError(undoError.message)
      setUndoing(false)
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] mx-auto w-full max-w-md px-5">
      <div
        role="status"
        className="flex items-center gap-3 rounded-lg border-2 border-ink bg-paper px-4 py-3 shadow-lg"
      >
        <p className="min-w-0 flex-1 font-bold">
          {error ?? `Logged ${completion.task.name}, +${completion.pointsEarned} pts`}
        </p>
        <button type="button" onClick={handleUndo} disabled={undoing} className="button-outline">
          Undo
        </button>
      </div>
    </div>
  )
}
