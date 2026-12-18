// The household's chores, grouped by category, with "Your usual" on top
// while all categories show. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. With 2 or
// more groups, category buttons on top, folded away like "Last 7 days", show
// one category at a time, or all of them. The pick is not saved. A tap on a
// simple chore's row logs 1, now, and more taps in the next second are
// ignored. Its side button opens the log panel for an amount, an earlier
// time or a note. A chore with a required note has no default, so a tap on
// its row opens the panel. A tap on a chore with options opens LogSheet,
// where one tap on an option logs it.

import { useId, useRef, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { CategoryArt } from './ChoreArt'
import { groupByCategory } from './groupByCategory'
import LogPanel from './LogPanel'
import LogSheet from './LogSheet'
import { pointsLabel } from './points'

// After a one-tap log, more taps on the row in this time are ignored, so
// quick taps send one log. Undo is there for a tap that was meant.
const TAP_PAUSE_MS = 1000

// usualTasks: your usual chores, most first. They show twice: on top, and in
// their category. onOptionAdded runs after someone adds an option in the
// log sheet, so the list loads again.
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

function ChoreRow({ task, onLogged, onOptionAdded }) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const opensSheet = task.hasOptions
  const needsPanel = task.requiresComment && !opensSheet
  const tapTogglesPanel = needsPanel || panelOpen
  const pointsId = useId()
  const rowButton = useRef(null)
  // The time of the last one-tap log that worked.
  const loggedAt = useRef(0)

  // One tap: logs 1, now, or what the sheet sends. More taps in the next
  // second are ignored. Returns true when the log worked.
  async function logNow(body) {
    if (sending || Date.now() - loggedAt.current < TAP_PAUSE_MS) {
      return false
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body })
      loggedAt.current = Date.now()
      setSending(false)
      onLogged(data.completion)
      return true
    } catch (logError) {
      setError(logError.message)
      setSending(false)
      return false
    }
  }

  // While the panel is open, its amount, time and note are not sent yet, so a
  // tap on the row closes it instead of logging 1 now.
  function handleRowTap() {
    if (opensSheet) {
      setError(null)
      setSheetOpen(true)
      return
    }
    if (tapTogglesPanel) {
      setPanelOpen((open) => !open)
      return
    }
    logNow({})
  }

  // The sheet closes after a log, and gives the focus back to the row.
  async function handleSheetPick(body) {
    if (await logNow(body)) {
      setSheetOpen(false)
    }
  }

  function closeSheet() {
    setSheetOpen(false)
    setError(null)
  }

  // The panel goes away: the focus goes to the row's Log button.
  function handlePanelLogged(completion) {
    setPanelOpen(false)
    rowButton.current.focus()
    onLogged(completion)
  }

  return (
    <li className="py-1">
      {/* Two buttons side by side, not one inside the other: screen
          readers and keyboards can't use a button inside a button. */}
      <div className="flex items-center gap-2">
        <button
          ref={rowButton}
          type="button"
          onClick={handleRowTap}
          aria-disabled={sending}
          aria-label={`Log ${task.name}`}
          aria-describedby={pointsId}
          aria-haspopup={opensSheet ? 'dialog' : undefined}
          aria-expanded={tapTogglesPanel ? panelOpen : undefined}
          className="-ml-3 flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-2 pl-3 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 aria-disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
            <span id={pointsId} className="block text-muted">
              {pointsLabel(task)}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="rounded-lg bg-marker px-4 py-2 font-bold text-on-marker"
          >
            Log
          </span>
        </button>
        {needsPanel || opensSheet ? (
          // The same width as the "⋯" button, so every Log button lines up.
          <span aria-hidden="true" className="w-11 shrink-0" />
        ) : (
          <button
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
      <ErrorMessage text={sheetOpen ? null : error} className="mt-2" />
      {panelOpen && <LogPanel task={task} onLogged={handlePanelLogged} />}
      {sheetOpen && (
        <LogSheet
          task={task}
          sending={sending}
          error={error}
          onPick={handleSheetPick}
          onOptionAdded={onOptionAdded}
          onClose={closeSheet}
        />
      )}
    </li>
  )
}
