// The sheet that "Log" opens on a chore with options. One tap on an option
// logs it, and ChoreRow closes the sheet. "How many, when, note" opens the
// fields for the amount, a note and an earlier time first. The options
// logged last come first. With more than 8, "Recent" shows the last 3 and a
// search field finds the others. On a chore where members add options,
// "+ Add new" at the end adds one at the chore's points and logs it. Such a
// chore may have no options yet: then the sheet shows only "+ Add new".

import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { checkLabelIsFree, MAX_OPTION_LABEL } from '../admin/choreInput'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import Sheet from '../components/Sheet'
import StatusMessage from '../components/StatusMessage'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody, useLogDetails } from './logInput'
import { activeOptions, pointsFor } from './points'
import { matchesText } from './search'
import { lastLoggedTime } from './time'

// With more options than this, "Recent" and a search field help to find one.
const SEARCH_FROM = 8
const RECENT_COUNT = 3

// The options logged last come first, then the ones never logged, in the
// order they were made.
function recentFirst(options) {
  return [...options].sort((a, b) => lastLoggedTime(b) - lastLoggedTime(a))
}

function resultText(count) {
  if (count === 0) {
    return 'None found.'
  }
  return `${count} found`
}

// error: the API's answer to the last log, from ChoreRow. onPick(body)
// sends the log.
export default function LogSheet({ task, sending, error, onPick, onOptionAdded, onClose }) {
  const [details, changeDetails] = useLogDetails()
  // A chore that needs a note starts with the fields open.
  const [detailsOpen, setDetailsOpen] = useState(task.requiresComment)
  const [problem, setProblem] = useState(null)
  const [search, setSearch] = useState('')
  const errorBox = useRef(null)
  const id = useId()
  const errorId = `${id}-error`
  const errorText = problem?.text ?? error

  const options = recentFirst(activeOptions(task))
  const isLong = options.length > SEARCH_FROM
  const searching = search.trim() !== ''
  const recent =
    isLong && !searching
      ? options.filter((option) => option.lastLoggedAt).slice(0, RECENT_COUNT)
      : []
  const listed = options.filter(
    (option) => !recent.includes(option) && matchesText(option.label, search),
  )

  // The error line is near the top: a long list may hide it.
  useEffect(() => {
    if (errorText) {
      errorBox.current.scrollIntoView({ block: 'nearest' })
    }
  }, [errorText])

  // False when the amount, the note or the time has a problem: it shows,
  // with the fields open.
  function detailsAreFine() {
    const found = checkDetails(task, details)
    setProblem(found)
    if (found) {
      setDetailsOpen(true)
      return false
    }
    return true
  }

  function pick(option) {
    if (sending) {
      return
    }
    if (detailsAreFine()) {
      onPick({ ...detailsBody(details), selectedOptionId: option.id })
    }
  }

  // The new option is added: log it, and load the list again.
  function handleAdded(newOption) {
    onOptionAdded()
    setSearch('')
    onPick({ ...detailsBody(details), selectedOptionId: newOption.id })
  }

  return (
    <Sheet title={task.name} onClose={onClose} pauseTaps>
      {options.length > 0 && <p className="mt-1 text-muted">Tap the one you did.</p>}

      <button
        type="button"
        onClick={() => setDetailsOpen((open) => !open)}
        aria-expanded={detailsOpen}
        aria-controls={`${id}-details`}
        className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
      >
        How many, when, note
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`size-6 shrink-0 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round] transition-transform motion-reduce:transition-none ${detailsOpen ? 'rotate-180' : ''}`}
        >
          <path d="M6 9 L12 15 L18 9" />
        </svg>
      </button>
      <div
        id={`${id}-details`}
        hidden={!detailsOpen}
        className="mt-2 rounded-lg border-2 border-ink bg-paper p-4"
      >
        <LogDetails
          task={task}
          details={details}
          onChange={changeDetails}
          errorField={problem?.field}
          errorId={errorId}
        />
      </div>
      <div ref={errorBox} className="relative">
        <ErrorMessage id={errorId} text={errorText} className="mt-3" />
      </div>

      {recent.length > 0 && (
        <section className="mt-4">
          <h3 className="font-marker text-xl font-bold">Recent</h3>
          <OptionList task={task} options={recent} sending={sending} onPick={pick} />
        </section>
      )}
      {isLong && (
        <input
          type="search"
          aria-label="Search options"
          placeholder="Search options"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="field-input mt-4"
        />
      )}
      <StatusMessage text={searching ? resultText(listed.length) : null} className="mt-2" />
      <section className="mt-4">
        {recent.length > 0 && <h3 className="font-marker text-xl font-bold">More</h3>}
        <OptionList task={task} options={listed} sending={sending} onPick={pick} />
      </section>

      {task.membersAddOptions && (
        <NewOptionForm
          task={task}
          startName={search}
          sending={sending}
          detailsAreFine={detailsAreFine}
          onAdded={handleAdded}
        />
      )}
    </Sheet>
  )
}

function OptionList({ task, options, sending, onPick }) {
  return (
    <ul className="divide-y-2 divide-ink/15">
      {options.map((option) => {
        const points = pointsFor(task, option)
        // An option worth no points shows no points.
        const pointsText = points > 0 ? `${points} pts` : null
        return (
          <li key={option.id}>
            {/* The label keeps a comma between the name and the points,
                which the flex layout drops from the text. */}
            <button
              type="button"
              onClick={() => onPick(option)}
              aria-disabled={sending}
              aria-label={pointsText ? `${option.label}, ${pointsText}` : option.label}
              className="-mx-3 flex min-h-12 w-[calc(100%+1.5rem)] items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 aria-disabled:opacity-60"
            >
              <span className="min-w-0 font-marker text-lg font-bold break-words">
                {option.label}
              </span>
              {pointsText && <span className="shrink-0 text-muted">{pointsText}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// "+ Add new": a name field and "Add and log". The option gets the chore's
// points, because only admins set points. detailsAreFine() is false when
// the amount, the note or the time has a problem, which the sheet shows.
function NewOptionForm({ task, startName, sending, detailsAreFine, onAdded }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false)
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

  async function add(event) {
    event.preventDefault()
    if (adding || sending) {
      return
    }
    const nameProblem = !name.trim()
      ? 'Give the new option a name.'
      : checkLabelIsFree(name, task.options)?.text
    setError(nameProblem ?? null)
    if (nameProblem || !detailsAreFine()) {
      return
    }

    setAdding(true)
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
    setAdding(false)
  }

  if (!open) {
    return (
      <button ref={openButton} type="button" onClick={openForm} className="button-outline mt-4">
        + Add new
      </button>
    )
  }

  return (
    <form onSubmit={add} className="mt-4">
      <FormField
        label="New option"
        autoFocus
        maxLength={MAX_OPTION_LABEL}
        errorId={error ? errorId : undefined}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <ErrorMessage id={errorId} text={error} className="mt-1" />
      <div className="mt-2 flex gap-2">
        <button type="submit" aria-disabled={adding || sending} className="button-primary">
          {adding ? 'Adding…' : 'Add and log'}
        </button>
        <button type="button" onClick={closeForm} className="button-outline shrink-0">
          Cancel
        </button>
      </div>
    </form>
  )
}
