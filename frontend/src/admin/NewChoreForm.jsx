// Admin: the form to add a chore, in the sheet on Chores. The name comes
// first. The last step, for the few chores that need it, is a list to pick
// from when you log, like Push, Pull and Legs. The API saves the chore and its list at
// once. A chore with "dinner" in its name starts with the kinds of dinner, by a tick box that
// is on: "Clean up after dinner" does not want them.

import { useId, useRef, useState } from 'react'
import { postOnce } from '../api/postOnce'
import { useSave } from '../api/useSave'
import { MAX_OPTION_LABEL } from '../chores/optionNames'
import CheckboxField from '../components/CheckboxField'
import Form from '../components/Form'
import { PlusIcon, TrashIcon } from '../components/icons'
import { isDinner } from '../logsheet/ideas'
import ErrorMessage from '../messages/ErrorMessage'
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
  const [wantsKinds, setWantsKinds] = useState(true)
  const [options, setOptions] = useState(() => [newOptionRow(), newOptionRow()])
  const { error, setError, saving, save } = useSave()
  const errorId = useId()
  const listHelpId = useId()
  const kindsHelpId = useId()
  const addOptionButton = useRef(null)
  const rows = filledRows(options, values.basePoints)
  const mayHaveKinds = !hasOptions && isDinner(values.name)
  const withKinds = mayHaveKinds && wantsKinds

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

  // The first problem of the list, with the key of its row. An empty list: the first row is
  // the wrong one.
  function checkList() {
    const problem = checkOptions(rows, values.membersAddOptions)
    const row = rows[problem?.optionIndex] ?? options[0]
    if (!problem || !row) {
      return problem
    }
    return { field: 'label', ...problem, optionKey: row.key }
  }

  const check = () => checkChore(values, true) ?? (hasOptions ? checkList() : null)

  function handleSubmit() {
    // The points go along also with a fixed list, where they do not count yet: they do once
    // everyone may add to the list.
    const body = {
      ...choreBody(values, hasOptions),
      hasOptions,
      basePoints: Number(values.basePoints),
    }
    if (withKinds) {
      Object.assign(body, { hasOptions: true, membersAddOptions: true, withKinds, options: [] })
    }
    if (hasOptions) {
      body.options = rows.map((row) => ({ label: row.label.trim(), points: Number(row.points) }))
    }

    save(async () => {
      const { task } = await postOnce('/tasks', body)
      onAdded(task)
    }, `Could not add ${body.name}.`)
  }

  return (
    <Form
      check={check}
      error={error}
      setError={setError}
      onSubmit={handleSubmit}
      className="mt-4 space-y-5"
    >
      <ChoreFields
        values={values}
        onChange={changeValue}
        categories={categories}
        total={totalText(values, hasOptions && rows.length > 0 ? rows : null)}
        pointsHelp="More work, more points: 1 for a quick job, 5 for a big one, 0 to only count it."
        error={error}
      />

      <div>
        <CheckboxField
          label="Has a list to pick from"
          checked={hasOptions}
          onChange={setHasOptions}
          describedBy={listHelpId}
        />
        <p id={listHelpId} className="mt-1 text-muted">
          For the gym: Push, Pull, Legs. You can also add names later.
        </p>
      </div>

      {mayHaveKinds && (
        <div>
          <CheckboxField
            label="Ask what the dinner was"
            checked={wantsKinds}
            onChange={setWantsKinds}
            describedBy={kindsHelpId}
          />
          <p id={kindsHelpId} className="mt-1 text-muted">
            Kinds like Pasta and Soup, with your dishes under them.
          </p>
        </div>
      )}

      {hasOptions && (
        <fieldset>
          <legend className="font-bold">The list</legend>
          <p className="text-muted">Leave the points empty to use the chore's points.</p>
          <ul className="mt-2 space-y-3">
            {options.map((option, index) => {
              const failedField = error?.optionKey === option.key ? error.field : null
              const labelFailed = failedField === 'label'
              const pointsFailed = failedField === 'points'
              const rowErrorId = `${errorId}-${option.key}`
              return (
                <li key={option.key} className="relative">
                  <div className="flex items-end gap-2">
                    <label className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">Name {index + 1}</span>
                      <input
                        maxLength={MAX_OPTION_LABEL}
                        aria-invalid={labelFailed}
                        aria-describedby={labelFailed ? rowErrorId : undefined}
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
                        aria-describedby={pointsFailed ? rowErrorId : undefined}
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
                      className="button-icon mb-0.5 border-danger text-danger"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                  <ErrorMessage
                    id={rowErrorId}
                    text={failedField ? error.text : null}
                    className="mt-1"
                  />
                </li>
              )
            })}
          </ul>
          <button
            ref={addOptionButton}
            type="button"
            onClick={() => setOptions((current) => [...current, newOptionRow()])}
            className="button-text mt-2 mb-3"
          >
            <PlusIcon />
            Add a row
          </button>
          <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
        </fieldset>
      )}

      <ErrorMessage text={error?.field ? null : error?.text} />
      <button type="submit" aria-disabled={saving} className="button-primary">
        {saving ? 'Adding…' : 'Add chore'}
      </button>
    </Form>
  )
}
