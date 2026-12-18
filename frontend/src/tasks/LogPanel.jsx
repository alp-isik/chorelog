// The form to log a chore with more than one tap: pick an option, the
// amount, a note, and "now" or an earlier time. The options the household
// logged last come first. With many options, a search field finds one. On a
// chore where members add options, "+ New option" (or "+ New dish" for a
// meal) adds one at the chore's points and picks it.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { checkLabelIsFree, MAX_OPTION_LABEL } from '../admin/choreInput'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { activeOptions as activeOptionsOf, earnedLabel, pointsFor } from './points'
import { matchesText } from './search'
import { lastLoggedTime, toLocalInputValue } from './time'

// The most times one log can count, like the API. More: log it again.
const MAX_QUANTITY = 10
// With more options than this, a search field helps to find one.
const SEARCH_FROM = 8

// The options logged last come first, then the ones never logged, in the
// order they were made.
function recentFirst(options) {
  return [...options].sort((a, b) => lastLoggedTime(b) - lastLoggedTime(a))
}

// What an option of this chore is called: a dish for a meal. Whole words
// only, so "dishwasher" is not a meal.
function optionWord(task) {
  if (/\b(meals?|dinner|lunch|breakfast|cook|food|dish(es)?)\b/i.test(task.name)) {
    return 'dish'
  }
  return 'option'
}

export default function LogPanel({ task, onLogged, onOptionAdded }) {
  const activeOptions = recentFirst(activeOptionsOf(task))
  const [optionId, setOptionId] = useState(activeOptions.length === 1 ? activeOptions[0].id : null)
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [when, setWhen] = useState('now')
  const [earlierTime, setEarlierTime] = useState('')
  // The latest time the picker allows: the moment "Earlier" was picked.
  const [latestTime, setLatestTime] = useState('')
  const [optionSearch, setOptionSearch] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const id = useId()
  const errorId = `${id}-error`

  const option = activeOptions.find((activeOption) => activeOption.id === optionId)
  const canShowPoints = !task.hasOptions || option
  const canLower = quantity > 1
  const canRaise = quantity < MAX_QUANTITY
  const word = optionWord(task)
  const shownOptions = activeOptions.filter((activeOption) =>
    matchesText(activeOption.label, optionSearch),
  )

  let submitLabel = 'Log it'
  const earned = canShowPoints ? earnedLabel(pointsFor(task, option, quantity)) : null
  if (sending) {
    submitLabel = 'Logging…'
  } else if (earned) {
    submitLabel = `Log it, ${earned}`
  }

  // The new option is picked. It shows after the list has loaded again.
  function handleOptionAdded(newOption) {
    setOptionId(newOption.id)
    setOptionSearch('')
    setError(null)
    onOptionAdded()
  }

  // The first problem as { text, field }, or null.
  function checkInput() {
    if (task.hasOptions && !option) {
      return { field: 'option', text: 'Pick which one you did.' }
    }
    if (task.requiresComment && !note.trim()) {
      return { field: 'note', text: 'This chore needs a note.' }
    }
    if (when === 'earlier') {
      const earlier = new Date(earlierTime)
      if (!earlierTime || isNaN(earlier)) {
        return { field: 'time', text: 'Pick when you did it.' }
      }
      if (earlier > new Date()) {
        return { field: 'time', text: 'Pick a time that is not in the future.' }
      }
    }
    return null
  }

  function lowerQuantity() {
    if (!canLower) {
      return
    }
    setQuantity((count) => count - 1)
  }

  function raiseQuantity() {
    if (!canRaise) {
      return
    }
    setQuantity((count) => count + 1)
  }

  function pickEarlier() {
    const now = toLocalInputValue(new Date())
    setWhen('earlier')
    setLatestTime(now)
    if (!earlierTime) {
      setEarlierTime(now)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const problem = checkInput()
    if (problem) {
      setError(problem)
      return
    }

    // Leave completedAt out for "now": a phone clock that runs ahead would
    // send a time in the future. The API takes up to 2 minutes ahead as now,
    // and refuses more.
    const body = { quantity }
    if (option) {
      body.selectedOptionId = option.id
    }
    if (note.trim()) {
      body.comment = note.trim()
    }
    if (when === 'earlier') {
      body.completedAt = new Date(earlierTime).toISOString()
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body })
      onLogged(data.completion)
    } catch (logError) {
      setError({ text: logError.message })
      setSending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 space-y-5 rounded-lg border-2 border-ink bg-paper p-4"
    >
      {task.hasOptions && (
        <fieldset aria-describedby={error?.field === 'option' ? errorId : undefined}>
          <legend className="font-bold">Which one?</legend>
          {activeOptions.length > SEARCH_FROM && (
            <input
              type="search"
              aria-label={`Find a ${word}`}
              placeholder={`Find a ${word}`}
              value={optionSearch}
              onChange={(event) => setOptionSearch(event.target.value)}
              className="field-input mt-2"
            />
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {shownOptions.map((activeOption) => {
              const points = pointsFor(task, activeOption)
              return (
                <label key={activeOption.id} className="choice max-w-full break-words">
                  <input
                    type="radio"
                    name={`${id}-option`}
                    className="sr-only"
                    checked={optionId === activeOption.id}
                    onChange={() => setOptionId(activeOption.id)}
                  />
                  {activeOption.label}
                  {/* The space stays out of the span: a screen reader drops a
                      space at the start of one. No points: nothing. */}
                  {points > 0 && (
                    <>
                      {' '}
                      <span className="font-normal">{points} pts</span>
                    </>
                  )}
                </label>
              )
            })}
          </div>
          {shownOptions.length === 0 && <p className="mt-2 text-muted">No {word} has that name.</p>}
          {task.membersAddOptions && (
            <NewOptionForm
              task={task}
              word={word}
              startName={optionSearch}
              onAdded={handleOptionAdded}
            />
          )}
        </fieldset>
      )}

      <div>
        <p id={`${id}-quantity`} className="font-bold">
          How many
        </p>
        <div className="mt-2 flex items-center gap-2">
          {/* aria-disabled, not disabled: at 1 or 10 the button keeps the focus. */}
          <button
            type="button"
            className="button-outline size-11 px-0"
            aria-label="One less"
            aria-disabled={!canLower}
            onClick={lowerQuantity}
          >
            −
          </button>
          {/* Only the buttons change it, so a plain number, read out when it changes. */}
          <output
            aria-labelledby={`${id}-quantity`}
            className="w-12 text-center text-xl font-bold tabular-nums"
          >
            {quantity}
          </output>
          <button
            type="button"
            className="button-outline size-11 px-0"
            aria-label="One more"
            aria-disabled={!canRaise}
            onClick={raiseQuantity}
          >
            +
          </button>
        </div>
      </div>

      <FormField
        label={task.requiresComment ? 'Note' : 'Note (optional)'}
        maxLength={500}
        errorId={error?.field === 'note' ? errorId : undefined}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />

      <fieldset>
        <legend className="font-bold">When</legend>
        <div className="mt-2 flex gap-2">
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={when === 'now'}
              onChange={() => setWhen('now')}
            />
            Now
          </label>
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={when === 'earlier'}
              onChange={pickEarlier}
            />
            Earlier
          </label>
        </div>
        {when === 'earlier' && (
          <div className="mt-3">
            <FormField
              label="Date and time"
              type="datetime-local"
              min="2000-01-01T00:00"
              max={latestTime}
              errorId={error?.field === 'time' ? errorId : undefined}
              value={earlierTime}
              onChange={(event) => setEarlierTime(event.target.value)}
            />
          </div>
        )}
      </fieldset>

      <ErrorMessage id={errorId} text={error?.text} />

      <button type="submit" aria-disabled={sending} className="button-primary">
        {submitLabel}
      </button>
    </form>
  )
}

// "+ New dish": a name field and Add. The option gets the chore's points,
// because only admins set points. It is not a form of its own: a form
// can't be inside the log form.
function NewOptionForm({ task, word, startName, onAdded }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const openButton = useRef(null)
  const errorId = useId()

  function openForm() {
    setName(startName.trim())
    setOpen(true)
  }

  // The field goes away: the focus goes back to the button that opened it.
  function closeForm() {
    flushSync(() => {
      setOpen(false)
      setError(null)
    })
    openButton.current.focus()
  }

  async function add() {
    if (sending) {
      return
    }
    const problem = !name.trim()
      ? `Give the ${word} a name.`
      : checkLabelIsFree(name, task.options)?.text
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/options`, {
        method: 'POST',
        body: { label: name.trim() },
      })
      setOpen(false)
      onAdded(data.option)
    } catch (addError) {
      setError(addError.message)
    }
    setSending(false)
  }

  // Enter in the field adds the option, and does not log the chore.
  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      add()
    }
  }

  if (!open) {
    return (
      <button ref={openButton} type="button" onClick={openForm} className="button-outline mt-3">
        + New {word}
      </button>
    )
  }

  return (
    <div className="mt-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormField
            label={`New ${word}`}
            autoFocus
            maxLength={MAX_OPTION_LABEL}
            errorId={error ? errorId : undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        <button type="button" onClick={add} aria-disabled={sending} className="button-outline h-12">
          {sending ? 'Adding…' : 'Add'}
        </button>
        <button type="button" onClick={closeForm} className="button-outline h-12">
          Cancel
        </button>
      </div>
      <ErrorMessage id={errorId} text={error} className="mt-1" />
    </div>
  )
}
