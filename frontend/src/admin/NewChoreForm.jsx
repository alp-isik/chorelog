// Admin: the form to add a chore, in the sheet on Chores. The name comes
// first. The last step, for the few chores that need it, is a list to pick
// from when you log, like Push, Pull and Legs. The API saves the chore and its list at
// once. A dinner starts with the kinds of dinner.

import { useId, useRef, useState } from 'react'
import { postOnce } from '../api/postOnce'
import { MAX_OPTION_LABEL } from '../chores/optionNames'
import { TrashIcon } from '../components/icons'
import { isDinner } from '../logsheet/ideas'
import ErrorMessage from '../messages/ErrorMessage'
import { useTellIfGone } from '../messages/messages'
import ChoreFields, { MembersAddField } from './ChoreFields'
import { checkChore, checkOptions, choreBody, emptyChoreValues, totalText } from './choreInput'

let nextOptionKey = 1

function newOptionRow() {
  return { key: nextOptionKey++, label: '', points: '' }
}

// The rows with something in them. A row without points gets the chore's.
function filledRows(options, basePoints) {
  return options
    .filter((option) => option.label.trim() !== '' || option.points !== '')
    .map((option) => ({ ...option, points: option.points === '' ? basePoints : option.points }))
}

// name and categoryId: what the form starts with, as text ('' for none).
// onAdded gets the new chore.
export default function NewChoreForm({ categories, categoryId, name, onAdded }) {
  const [values, setValues] = useState({ ...emptyChoreValues, categoryId, name })
  const [hasOptions, setHasOptions] = useState(false)
  const [options, setOptions] = useState(() => [newOptionRow(), newOptionRow()])
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const listHelpId = useId()
  const addOptionButton = useRef(null)
  const tellIfGone = useTellIfGone()
  const rows = filledRows(options, values.basePoints)
  const withKinds = !hasOptions && isDinner(values.name)

  function changeValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function changeOption(key, field, value) {
    setOptions((current) =>
      current.map((option) => (option.key === key ? { ...option, [field]: value } : option)),
    )
  }

  // The row and its button go away: the focus moves to "Add a row".
  function removeOption(key) {
    setOptions((current) => current.filter((option) => option.key !== key))
    setError(null)
    addOptionButton.current.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    let problem = checkChore(values, true)
    if (!problem && hasOptions) {
      problem = checkOptions(rows, values.membersAddOptions)
    }
    if (problem) {
      setError({ ...problem, optionKey: rows[problem.optionIndex]?.key })
      return
    }

    const body = { ...choreBody(values, hasOptions), hasOptions }
    if (withKinds) {
      Object.assign(body, { hasOptions: true, membersAddOptions: true, withKinds, options: [] })
    }
    if (hasOptions) {
      body.options = rows.map((row) => ({ label: row.label.trim(), points: Number(row.points) }))
    }

    setError(null)
    setSending(true)
    try {
      const data = await postOnce('/tasks', body)
      onAdded(data.task)
    } catch (createError) {
      setError({ text: createError.message })
      tellIfGone(`Could not add ${body.name}.`, createError)
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-5">
      <ChoreFields
        values={values}
        onChange={changeValue}
        categories={categories}
        total={totalText(values, hasOptions && rows.length > 0 ? rows : null)}
        pointsHelp="More work, more points: 1 for a quick job, 5 for a big one."
        errorField={error?.field}
        errorId={errorId}
      />

      <div>
        <label className="flex items-center gap-3 font-bold">
          <input
            type="checkbox"
            checked={hasOptions}
            onChange={(event) => setHasOptions(event.target.checked)}
            aria-describedby={listHelpId}
            className="size-5 shrink-0 accent-marker"
          />
          Has a list to pick from
        </label>
        <p id={listHelpId} className="mt-1 text-muted">
          {withKinds
            ? 'A dinner gets its own: kinds like Pasta and Soup, with your dishes under them.'
            : 'For the gym: Push, Pull, Legs. You can also add names later, when you log.'}
        </p>
      </div>

      {hasOptions && (
        <fieldset>
          <legend className="font-bold">The list</legend>
          <p className="text-muted">Leave the points empty to use the chore's points.</p>
          <ul className="mt-2 space-y-3">
            {options.map((option, index) => {
              const failedField = error?.optionKey === option.key ? error.field : null
              const labelFailed = failedField === 'label'
              const pointsFailed = failedField === 'points'
              return (
                <li key={option.key} className="flex items-end gap-2">
                  <label className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">Name {index + 1}</span>
                    <input
                      maxLength={MAX_OPTION_LABEL}
                      aria-invalid={labelFailed}
                      aria-describedby={labelFailed ? errorId : undefined}
                      value={option.label}
                      onChange={(event) => changeOption(option.key, 'label', event.target.value)}
                      className="field-input mt-1"
                    />
                  </label>
                  <label className="w-20">
                    <span className="block text-sm font-bold">Points {index + 1}</span>
                    <input
                      inputMode="numeric"
                      placeholder={values.basePoints}
                      aria-invalid={pointsFailed}
                      aria-describedby={pointsFailed ? errorId : undefined}
                      value={option.points}
                      onChange={(event) => changeOption(option.key, 'points', event.target.value)}
                      className="field-input mt-1"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeOption(option.key)}
                    aria-label={`Remove row ${index + 1}`}
                    title="Remove"
                    className="button-icon mb-1 border-danger text-danger"
                  >
                    <TrashIcon />
                  </button>
                </li>
              )
            })}
          </ul>
          <button
            ref={addOptionButton}
            type="button"
            onClick={() => setOptions((current) => [...current, newOptionRow()])}
            className="button-outline mt-3 mb-5"
          >
            Add a row
          </button>
          <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
        </fieldset>
      )}

      <ErrorMessage id={errorId} text={error?.text} />
      <button type="submit" aria-disabled={sending} className="button-primary">
        {sending ? 'Adding…' : 'Add chore'}
      </button>
    </form>
  )
}
