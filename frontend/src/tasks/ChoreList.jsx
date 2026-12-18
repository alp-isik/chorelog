// The household's chores, grouped by category, with "Your usual" on top
// while all categories show. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. With 2 or
// more groups, category buttons on top, folded away under one row, show
// one category at a time, or all of them. The pick is not saved. A tap on a
// simple chore's row logs 1, now, and more taps in the next second are
// ignored. Its "⋯" button opens LogFormSheet for an amount, an earlier day
// or a note. A chore with a required note has no default, so a tap on its
// row opens LogFormSheet. A tap on a chore with options opens LogSheet,
// where one tap on an option logs it. After a log, Undo takes the place of
// "⋯" in the row that was tapped, until its time is up. A chore that was
// done today shows who did it last, on the line of the points.

import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { CategoryArt } from './ChoreArt'
import { groupByCategory } from './groupByCategory'
import LogFormSheet from './LogFormSheet'
import LogSheet from './LogSheet'
import { pointsLabel } from './points'
import { dayKey, today } from './time'
import UndoButton from './UndoButton'

// After a log or an undo, taps on the row in this time are ignored, so quick
// taps send one log. Undo is there for a tap that was not meant.
const TAP_PAUSE_MS = 1000

// The button at the side ("⋯" or Undo) ignores taps this soon after a log or
// an undo: the second tap of a double tap. Shorter, because a person who sees
// a wrong log taps Undo fast.
const SIDE_PAUSE_MS = 500

// usualTasks: your usual chores, most first. They show twice: on top, and in
// their category. user: the person who looks. onOptionAdded runs after
// someone adds an option in the log sheet, so the list loads again.
export default function ChoreList({ tasks, usualTasks, user, onLogged, onUndone, onOptionAdded }) {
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
                user={user}
                onLogged={onLogged}
                onUndone={onUndone}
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
                user={user}
                onLogged={onLogged}
                onUndone={onUndone}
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

// A fold: a row with the picked category and a chevron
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

// "You" or a name when the chore was done today, or null.
function doneTodayBy(task, user) {
  if (!task.lastLoggedAt || !task.lastLoggedBy) {
    return null
  }
  const { timeZone } = user.group
  if (dayKey(new Date(task.lastLoggedAt), timeZone) !== today(timeZone)) {
    return null
  }
  return task.lastLoggedBy.id === user.id ? 'You' : task.lastLoggedBy.username
}

function ChoreRow({ task, user, onLogged, onUndone, onOptionAdded }) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  // The log that Undo takes back, or null when its time is up.
  const [lastLog, setLastLog] = useState(null)
  const [undoing, setUndoing] = useState(false)
  // Each undo that fails starts the countdown again, so there is time to
  // read the error and try once more.
  const [failedUndos, setFailedUndos] = useState(0)
  const busy = sending || undoing
  const opensSheet = task.hasOptions || task.requiresComment
  const pointsId = useId()
  const doneBy = doneTodayBy(task, user)
  const rowButton = useRef(null)
  const sideBox = useRef(null)
  const errorBox = useRef(null)
  // The time of the last log or undo that worked.
  const changedAt = useRef(0)

  // An open sheet shows the error itself.
  const rowError = sheetOpen ? null : error

  // The tab bar may hide the error of a row at the bottom of the screen.
  useEffect(() => {
    if (rowError) {
      errorBox.current.scrollIntoView({ block: 'nearest' })
    }
  }, [rowError])

  // Shows Undo for a log, or takes Undo away with null. The button that is
  // there now goes away: if it has the focus, the focus goes to Log.
  function changeSideButton(log) {
    if (sideBox.current.contains(document.activeElement)) {
      rowButton.current.focus({ preventScroll: true })
    }
    setLastLog(log)
  }

  // One tap: logs 1, now, or what a sheet sends. Returns true when the log
  // worked.
  async function logNow(body) {
    if (busy || Date.now() - changedAt.current < TAP_PAUSE_MS) {
      return false
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body })
      changedAt.current = Date.now()
      setSending(false)
      changeSideButton(data.completion)
      onLogged(data.completion)
      return true
    } catch (logError) {
      setError(logError.message)
      setSending(false)
      return false
    }
  }

  async function handleUndo() {
    if (busy || Date.now() - changedAt.current < SIDE_PAUSE_MS) {
      return
    }

    setError(null)
    setUndoing(true)
    try {
      await apiRequest(`/completions/${lastLog.id}`, { method: 'DELETE' })
      changedAt.current = Date.now()
      changeSideButton(null)
      onUndone(lastLog)
    } catch (undoError) {
      setError(undoError.message)
      setFailedUndos((count) => count + 1)
    }
    setUndoing(false)
  }

  function openSheet() {
    setError(null)
    setSheetOpen(true)
  }

  function handleRowTap() {
    if (busy) {
      return
    }
    if (opensSheet) {
      openSheet()
      return
    }
    logNow({})
  }

  function handleMoreTap() {
    if (busy || Date.now() - changedAt.current < SIDE_PAUSE_MS) {
      return
    }
    openSheet()
  }

  // The sheet closes after a log. It gives the focus back to the button that
  // opened it, but Undo takes the place of "⋯": the focus goes to Log.
  async function handleSheetLog(body) {
    if (await logNow(body)) {
      flushSync(() => setSheetOpen(false))
      rowButton.current.focus({ preventScroll: true })
    }
  }

  function closeSheet() {
    setSheetOpen(false)
    setError(null)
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
          aria-disabled={busy}
          aria-label={`Log ${task.name}`}
          aria-describedby={pointsId}
          aria-haspopup={opensSheet ? 'dialog' : undefined}
          className="-ml-3 flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-2 pl-3 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10 aria-disabled:opacity-60"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
            {/* One line, also with a long name: the row keeps its height when
                the list loads again. */}
            <span id={pointsId} className="relative flex gap-3 whitespace-nowrap text-muted">
              {pointsLabel(task)}
              {doneBy && (
                <>
                  <span className="sr-only">, done by {doneBy} today</span>
                  <span aria-hidden="true" className="flex min-w-0 items-center gap-1">
                    <svg
                      viewBox="0 0 24 24"
                      className="size-4 shrink-0 fill-none stroke-tick stroke-[3.5] [stroke-linecap:round] [stroke-linejoin:round]"
                    >
                      <path d="M4 13 L9.5 18.5 L20 6" />
                    </svg>
                    <span className="truncate">{doneBy}</span>
                    <span className="-ml-1">, today</span>
                  </span>
                </>
              )}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="rounded-lg bg-marker px-4 py-2 font-bold text-on-marker"
          >
            Log
          </span>
        </button>
        {/* Always the same size, also when empty: every Log button lines up,
            and nothing in the row moves when Undo comes and goes. */}
        <div ref={sideBox} className="size-11 shrink-0">
          {lastLog && (
            <UndoButton
              choreName={task.name}
              countdownKey={`${lastLog.id}-${failedUndos}`}
              undoing={undoing}
              disabled={busy}
              onUndo={handleUndo}
              onTimeUp={() => changeSideButton(null)}
            />
          )}
          {!lastLog && !opensSheet && (
            <button
              type="button"
              onClick={handleMoreTap}
              aria-label={`More for ${task.name}`}
              aria-haspopup="dialog"
              className="button-outline size-11 px-0 text-xl leading-none"
            >
              ⋯
            </button>
          )}
        </div>
      </div>
      <div ref={errorBox} className="relative">
        <ErrorMessage text={rowError} className="mt-2" />
      </div>
      {sheetOpen && task.hasOptions && (
        <LogSheet
          task={task}
          timeZone={user.group.timeZone}
          sending={sending}
          error={error}
          onPick={handleSheetLog}
          onOptionAdded={onOptionAdded}
          onClose={closeSheet}
        />
      )}
      {sheetOpen && !task.hasOptions && (
        <LogFormSheet
          task={task}
          timeZone={user.group.timeZone}
          sending={sending}
          error={error}
          onLog={handleSheetLog}
          onClose={closeSheet}
        />
      )}
    </li>
  )
}
