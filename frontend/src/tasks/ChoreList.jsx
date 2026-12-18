// The household's chores, grouped by category, with "Your usual" on top
// while all categories show. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. With 2 or
// more groups, category buttons on top, folded away like "Last 7 days", show
// one category at a time, or all of them. The pick is not saved. A tap on a
// simple chore's row logs 1, now, and more taps in the next second are
// ignored. Its side button opens the log panel for an amount, an earlier
// time or a note. A chore with 1 to 4 options shows them as buttons on its
// row, and a tap on one logs it. A chore with more options or a required
// note has no default, so a tap on its row opens the panel.

import { useId, useRef, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { CategoryArt } from './ChoreArt'
import { groupByCategory } from './groupByCategory'
import LogPanel from './LogPanel'
import { pointsLabel } from './points'

// After a one-tap log, more taps on the row in this time are ignored, so
// quick taps send one log. Undo is there for a tap that was meant.
const TAP_PAUSE_MS = 1000
// A chore with at most this many options shows them as buttons on its row.
const MAX_OPTION_BUTTONS = 4

// usualTasks: your usual chores, most first. They show twice: on top, and in
// their category. onOptionAdded runs after someone adds an option in the
// log panel, so the list loads again.
export default function ChoreList({ tasks, usualTasks, onLogged, onOptionAdded }) {
  // The id of the picked group, or 'all'.
  const [category, setCategory] = useState('all')

  const groups = groupByCategory(tasks)
  // A picked category that is gone after a reload shows all of them again.
  const picked = groups.find((group) => group.id === category)
  const shownGroups = picked ? [picked] : groups
  const showUsual = !picked && usualTasks.length > 0
  // With no categories at all, an "Other" heading says nothing.
  const hasCategories = groups.length > 1 || groups[0].id !== 'none'

  return (
    <div className="mt-3 space-y-3">
      {groups.length > 1 && (
        <CategoryPicker groups={groups} picked={picked?.id ?? 'all'} onPick={setCategory} />
      )}
      {showUsual && (
        <section>
          <CategoryHeading name="Your usual" />
          <ul className="divide-y-2 divide-ink/15">
            {usualTasks.map((task) => (
              <ChoreRow
                key={task.id}
                task={task}
                onLogged={onLogged}
                onOptionAdded={onOptionAdded}
              />
            ))}
          </ul>
        </section>
      )}
      {shownGroups.map((group) => (
        <section key={group.id}>
          {hasCategories && <CategoryHeading name={group.name} />}
          {!hasCategories && showUsual && <CategoryHeading name="All chores" />}
          <ul className="divide-y-2 divide-ink/15">
            {group.tasks.map((task) => (
              <ChoreRow
                key={task.id}
                task={task}
                onLogged={onLogged}
                onOptionAdded={onOptionAdded}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function CategoryHeading({ name }) {
  return (
    <h2 className="flex items-center justify-between gap-2 font-marker text-xl font-bold">
      <span className="min-w-0 break-words">{name}</span>
      <CategoryArt name={name} />
    </h2>
  )
}

// A fold like "Last 7 days": a row with the picked category and a chevron
// at the side. A tap opens the category buttons, which wrap onto more lines.
// They stay open after a pick, so you can look through them one by one.
function CategoryPicker({ groups, picked, onPick }) {
  const [open, setOpen] = useState(false)
  const buttonsId = useId()
  const categories = [{ id: 'all', name: 'All' }, ...groups]
  const pickedName = categories.find((category) => category.id === picked).name

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={buttonsId}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left font-marker text-xl font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
      >
        <span className="min-w-0 break-words">Category: {pickedName}</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`size-7 shrink-0 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round] transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9 L12 15 L18 9" />
        </svg>
      </button>
      <fieldset id={buttonsId} hidden={!open} className="mt-2">
        <legend className="sr-only">Show chores for</legend>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((category) => (
            <label
              key={category.id}
              className="choice max-w-full px-2.5 py-1 font-marker break-words"
            >
              <input
                type="radio"
                name="category"
                checked={picked === category.id}
                onChange={() => onPick(category.id)}
                className="sr-only"
              />
              {category.name}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

// The active options shown as buttons on the row, or null: a chore with 1
// to 4 options and no required note.
function optionButtonsOf(task) {
  const activeOptions = task.options.filter((option) => option.isActive)
  if (!task.hasOptions || task.requiresComment || activeOptions.length > MAX_OPTION_BUTTONS) {
    return null
  }
  return activeOptions
}

function ChoreRow({ task, onLogged, onOptionAdded }) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const optionButtons = optionButtonsOf(task)
  const needsPanel = (task.hasOptions || task.requiresComment) && !optionButtons
  const tapTogglesPanel = needsPanel || panelOpen
  const pointsId = useId()
  const rowButton = useRef(null)
  const moreButton = useRef(null)
  // The time of the last one-tap log that worked.
  const loggedAt = useRef(0)

  // One tap: logs 1, now, with the option when one is given. More taps in
  // the next second are ignored.
  async function logNow(body) {
    if (sending || Date.now() - loggedAt.current < TAP_PAUSE_MS) {
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body })
      loggedAt.current = Date.now()
      onLogged(data.completion)
    } catch (logError) {
      setError(logError.message)
    }
    setSending(false)
  }

  // While the panel is open, its amount, time and note are not sent yet, so a
  // tap on the row closes it instead of logging 1 now.
  function handleRowTap() {
    if (tapTogglesPanel) {
      setPanelOpen((open) => !open)
      return
    }
    logNow({})
  }

  // The panel and its button go away: the focus goes to the row's Log
  // button, or to "More" on a row with option buttons.
  function handlePanelLogged(completion) {
    setPanelOpen(false)
    ;(rowButton.current ?? moreButton.current).focus()
    onLogged(completion)
  }

  const nameAndPoints = (
    <span className="min-w-0 flex-1">
      <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
      <span id={pointsId} className="block text-muted">
        {pointsLabel(task)}
      </span>
    </span>
  )

  return (
    <li className="py-1">
      {/* Two buttons side by side, not one inside the other: screen
          readers and keyboards can't use a button inside a button. */}
      <div className="flex items-center gap-2">
        {optionButtons ? (
          <div className="flex min-w-0 flex-1 items-center py-2">{nameAndPoints}</div>
        ) : (
          <button
            ref={rowButton}
            type="button"
            onClick={handleRowTap}
            aria-disabled={sending}
            aria-label={`Log ${task.name}`}
            aria-describedby={pointsId}
            aria-expanded={tapTogglesPanel ? panelOpen : undefined}
            className="-ml-3 flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-2 pl-3 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 aria-disabled:opacity-60"
          >
            {nameAndPoints}
            <span
              aria-hidden="true"
              className="rounded-lg bg-marker px-4 py-2 font-bold text-on-marker"
            >
              Log
            </span>
          </button>
        )}
        {needsPanel ? (
          // The same width as the "⋯" button, so every Log button lines up.
          <span aria-hidden="true" className="w-11 shrink-0" />
        ) : (
          <button
            ref={moreButton}
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            aria-label={`More for ${task.name}`}
            aria-expanded={panelOpen}
            className="button-outline size-11 shrink-0 px-0 text-xl leading-none"
          >
            ⋯
          </button>
        )}
      </div>
      {optionButtons && (
        <div className="flex flex-wrap gap-2 pb-2">
          {optionButtons.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => logNow({ selectedOptionId: option.id })}
              aria-disabled={sending}
              aria-label={`Log ${task.name}: ${option.label}`}
              className="max-w-full min-h-11 rounded-lg bg-marker px-4 py-2 font-bold break-words text-on-marker focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker aria-disabled:opacity-60"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <ErrorMessage text={error} className="mt-2" />
      {panelOpen && (
        <LogPanel task={task} onLogged={handlePanelLogged} onOptionAdded={onOptionAdded} />
      )}
    </li>
  )
}
