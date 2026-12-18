// The sheet that "Log" opens on a chore with options. One tap on an option
// logs it, and ChoreRow closes the sheet. "How many, when, note" opens the
// fields for the amount, a note and an earlier day first. An earlier day is
// said right over the names, and stays in view in a long list. The options keep
// the order they were made in. With more than 8, "Recent" on top shows the 3
// logged last, then a field that searches, then all of them. On a chore
// where members add options, a name field with "Log it" logs without a pick,
// or adds the new name and logs it. With many options that field also
// searches.

import { useEffect, useId, useRef, useState } from 'react'
import { isSameLabel, MAX_OPTION_LABEL } from '../admin/choreInput'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import Sheet from '../components/Sheet'
import StatusMessage from '../components/StatusMessage'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody, pickedDayText, useLogDetails } from './logInput'
import { activeOptions, earnedLabel, pointsFor } from './points'
import { matchesText } from './search'
import { lastLoggedTime } from './time'

// With more options than this, "Recent" and a search help to find one.
const SEARCH_FROM = 8
const RECENT_COUNT = 3

// The options logged last, newest first.
function loggedLast(options, count) {
  return options
    .filter((option) => option.lastLoggedAt)
    .sort((a, b) => lastLoggedTime(b) - lastLoggedTime(a))
    .slice(0, count)
}

function resultText(count) {
  if (count === 0) {
    return 'None found.'
  }
  return `${count} found`
}

// error: the API's answer to the last log, from ChoreRow. onPick(body)
// sends the log. openTap: see Sheet.
export default function LogSheet({
  task,
  timeZone,
  sending,
  error,
  openTap,
  onPick,
  onOptionAdded,
  onClose,
}) {
  const [details, changeDetails] = useLogDetails()
  // A chore that needs a note starts with the fields open.
  const [detailsOpen, setDetailsOpen] = useState(task.requiresComment)
  const [problem, setProblem] = useState(null)
  const [typed, setTyped] = useState('')
  const errorBox = useRef(null)
  const id = useId()
  const errorId = `${id}-error`
  const errorText = problem?.text ?? error
  const dayText = pickedDayText(details, timeZone)

  // In the order they were made, as the API sends them.
  const options = activeOptions(task)
  const isLong = options.length > SEARCH_FROM
  const searching = isLong && typed.trim() !== ''
  const recent = isLong && !searching ? loggedLast(options, RECENT_COUNT) : []
  const listed = searching ? options.filter((option) => matchesText(option.label, typed)) : options

  // The error line is near the top: a long list may hide it.
  useEffect(() => {
    if (errorText) {
      errorBox.current.scrollIntoView({ block: 'nearest' })
    }
  }, [errorText])

  // False when the amount, the note or the day has a problem: it shows,
  // with the fields open.
  function detailsAreFine() {
    const found = checkDetails(task, details, timeZone)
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
      onPick({ ...detailsBody(details, timeZone), selectedOptionId: option.id })
    }
  }

  // option: the one the name field added or found, or null without a name.
  function logNamed(option) {
    const body = detailsBody(details, timeZone)
    if (option) {
      body.selectedOptionId = option.id
    }
    onPick(body)
  }

  // With an earlier day, a tap on a name logs for that day.
  function pickText() {
    if (dayText) {
      return `Pick one to log${dayText}.`
    }
    if (task.membersAddOptions) {
      return 'Pick one to log, or log it below.'
    }
    return 'Pick one to log.'
  }

  const nameForm = task.membersAddOptions && (
    <NameForm
      task={task}
      quantity={details.quantity}
      dayText={dayText}
      name={typed}
      onNameChange={setTyped}
      sending={sending}
      detailsAreFine={detailsAreFine}
      onAdded={onOptionAdded}
      onLog={logNamed}
    />
  )

  return (
    <Sheet title={task.name} onClose={onClose} openTap={openTap}>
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
          timeZone={timeZone}
          details={details}
          onChange={changeDetails}
          errorField={problem?.field}
          errorId={errorId}
        />
      </div>
      <div ref={errorBox} className="relative">
        <ErrorMessage id={errorId} text={errorText} className="mt-3" />
      </div>

      {options.length > 0 && (
        <p
          className={
            dayText
              ? 'sticky top-0 z-10 -mx-5 mt-1 bg-board bg-(image:--grain) px-5 py-2 font-bold'
              : 'mt-3 text-muted'
          }
        >
          {pickText()}
        </p>
      )}
      {recent.length > 0 && (
        <section className="mt-4">
          <h3 className="font-marker text-xl font-bold">Recent</h3>
          <OptionList task={task} options={recent} sending={sending} onPick={pick} />
        </section>
      )}
      {isLong && nameForm}
      {isLong && !nameForm && (
        <input
          type="search"
          aria-label="Search the list"
          placeholder="Search the list"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="field-input mt-4"
        />
      )}
      <StatusMessage text={searching ? resultText(listed.length) : null} className="mt-2" />
      {options.length > 0 && (
        <section className="mt-4">
          {recent.length > 0 && <h3 className="font-marker text-xl font-bold">All</h3>}
          <OptionList task={task} options={listed} sending={sending} onPick={pick} />
        </section>
      )}
      {!isLong && nameForm}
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
                which the flex layout drops from the text. scroll-mt: a name
                that gets the focus stops under the line with the day. */}
            <button
              type="button"
              onClick={() => onPick(option)}
              aria-disabled={sending}
              aria-label={pointsText ? `${option.label}, ${pointsText}` : option.label}
              className="-mx-3 flex min-h-12 scroll-mt-18 w-[calc(100%+1.5rem)] items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 aria-disabled:opacity-60"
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

// "What was it?" with "Log it". Without a name it logs without a pick. The
// name of an option in the list logs that one. A new name is added first, at
// the chore's points, because only admins set points. detailsAreFine() is
// false when the amount, the note or the day has a problem, which the sheet
// shows.
function NameForm({
  task,
  quantity,
  dayText,
  name,
  onNameChange,
  sending,
  detailsAreFine,
  onAdded,
  onLog,
}) {
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false)
  const id = useId()
  const errorId = `${id}-error`
  const helpId = `${id}-help`
  const busy = adding || sending
  const option = task.options.find((candidate) => isSameLabel(candidate.label, name)) ?? null
  const isNew = name.trim() !== '' && !option

  const earned = earnedLabel(pointsFor(task, option, quantity))
  const action = isNew ? 'Add and log' : 'Log it'
  let buttonText = [`${action}${dayText}`, earned].filter(Boolean).join(', ')
  if (busy) {
    buttonText = 'Logging…'
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) {
      return
    }
    setError(null)
    if (option && !option.isActive) {
      setError(`"${option.label}" is archived. An admin can bring it back in "Edit list".`)
      return
    }
    if (!detailsAreFine()) {
      return
    }
    if (!isNew) {
      onLog(option)
      return
    }

    setAdding(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/options`, {
        method: 'POST',
        body: { label: name.trim() },
      })
      onAdded()
      onLog(data.option)
    } catch (addError) {
      setError(addError.message)
    }
    setAdding(false)
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <FormField
        label="What was it? (optional)"
        autoComplete="off"
        maxLength={MAX_OPTION_LABEL}
        describedBy={helpId}
        errorId={error ? errorId : undefined}
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
      />
      <p id={helpId} className="mt-1 text-muted">
        Type a name, and you can pick it next time.
      </p>
      <ErrorMessage id={errorId} text={error} className="mt-1" />
      <button type="submit" aria-disabled={busy} className="button-primary mt-3">
        {buttonText}
      </button>
    </form>
  )
}
