// Admin: the options of a "pick one" chore. Each change saves at once,
// then the page loads the chore again. Remove archives an option that was
// logged (its logs keep their points) and deletes one that never was.

import { useState } from 'react'
import { apiRequest } from '../api'
import { MAX_OPTION_LABEL, isValidPoints } from './choreInput'

export default function OptionsEditor({ task, onChanged }) {
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const activeOptions = task.options.filter((option) => option.isActive)
  const archivedOptions = task.options.filter((option) => !option.isActive)
  const optionsPath = `/tasks/${task.id}/options`

  // Runs one API call, then shows its message and loads the chore again.
  async function save(request) {
    setMessage(null)
    setError(null)
    try {
      const data = await request()
      setMessage(data?.message ?? 'Saved.')
      onChanged()
      return true
    } catch (saveError) {
      setError(saveError.message)
      return false
    }
  }

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">Options</h2>
      <p className="text-muted">Each change here saves at once.</p>

      <ul className="mt-4 space-y-4">
        {activeOptions.map((option) => (
          <OptionRow
            // A new key after a save, so the fields show the saved values.
            key={`${option.id}-${option.label}-${option.points}`}
            option={option}
            isLast={activeOptions.length === 1}
            onSave={(fields) =>
              save(() =>
                apiRequest(`${optionsPath}/${option.id}`, { method: 'PATCH', body: fields }),
              )
            }
            onRemove={() =>
              save(() => apiRequest(`${optionsPath}/${option.id}`, { method: 'DELETE' }))
            }
          />
        ))}
      </ul>

      <AddOptionForm
        onAdd={(fields) => save(() => apiRequest(optionsPath, { method: 'POST', body: fields }))}
      />

      {message && (
        <p role="status" className="mt-4 font-bold">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 font-bold text-danger">
          {error}
        </p>
      )}

      {archivedOptions.length > 0 && (
        <>
          <h3 className="mt-8 font-marker text-xl font-bold">Archived options</h3>
          <ul className="mt-2 divide-y-2 divide-ink/15">
            {archivedOptions.map((option) => (
              <li key={option.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  {option.label} <span className="text-muted">{option.points} pts</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    save(() =>
                      apiRequest(`${optionsPath}/${option.id}`, {
                        method: 'PATCH',
                        body: { isActive: true },
                      }),
                    )
                  }
                  aria-label={`Bring back ${option.label}`}
                  className="button-outline"
                >
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function OptionRow({ option, isLast, onSave, onRemove }) {
  const [label, setLabel] = useState(option.label)
  const [points, setPoints] = useState(String(option.points))
  const [problem, setProblem] = useState(null)
  const changed = label !== option.label || points !== String(option.points)

  function handleSave(event) {
    event.preventDefault()
    if (!label.trim()) {
      setProblem('The option needs a name.')
      return
    }
    if (!isValidPoints(points)) {
      setProblem('Points must be a whole number from 0.')
      return
    }
    setProblem(null)
    onSave({ label: label.trim(), points: Number(points) })
  }

  return (
    <li>
      <form onSubmit={handleSave} className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Name</span>
          <input
            required
            maxLength={MAX_OPTION_LABEL}
            aria-label={`Name of ${option.label}`}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <label className="w-20">
          <span className="block text-sm font-bold">Points</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            required
            aria-label={`Points of ${option.label}`}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        {changed ? (
          <button type="submit" aria-label={`Save ${option.label}`} className="button-outline h-11">
            Save
          </button>
        ) : (
          <button
            type="button"
            onClick={onRemove}
            disabled={isLast}
            aria-label={`Remove ${option.label}`}
            title={isLast ? 'A chore with options needs at least one.' : undefined}
            className="button-outline h-11"
          >
            Remove
          </button>
        )}
      </form>
      {problem && (
        <p role="alert" className="mt-1 font-bold text-danger">
          {problem}
        </p>
      )}
    </li>
  )
}

function AddOptionForm({ onAdd }) {
  const [label, setLabel] = useState('')
  const [points, setPoints] = useState('')
  const [problem, setProblem] = useState(null)

  async function handleAdd(event) {
    event.preventDefault()
    if (!label.trim()) {
      setProblem('The option needs a name.')
      return
    }
    if (!isValidPoints(points)) {
      setProblem('Points must be a whole number from 0.')
      return
    }
    setProblem(null)
    const added = await onAdd({ label: label.trim(), points: Number(points) })
    if (added) {
      setLabel('')
      setPoints('')
    }
  }

  return (
    <form onSubmit={handleAdd} className="mt-6">
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-sm font-bold">New option</span>
          <input
            required
            maxLength={MAX_OPTION_LABEL}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <label className="w-20">
          <span className="block text-sm font-bold">New points</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            required
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <button type="submit" className="button-outline h-11">
          Add option
        </button>
      </div>
      {problem && (
        <p role="alert" className="mt-1 font-bold text-danger">
          {problem}
        </p>
      )}
    </form>
  )
}
