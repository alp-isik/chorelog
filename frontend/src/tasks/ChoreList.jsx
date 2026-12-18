// The household's chores, grouped by category, with "Your usual" on top
// while all categories show. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. Buttons on
// top, folded away under one row, show all chores, the ones not done in a
// while (the oldest last log first), or one category. A tap on the name of a
// chore opens its page. Only "Log" logs: 1, now, and more taps in the next
// second are ignored. "⋯" opens LogFormSheet for an amount, an earlier day or
// a note. A chore with a required note has no default, so its "Log" opens
// LogFormSheet. "Log" on a chore with options opens LogSheet, where one tap on
// an option logs it. After a log, Undo takes the place of "⋯" in the row that
// was tapped, until its time is up. A chore that was done today shows who did
// it last, when, and how often, on the line of the points.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { ForwardIcon } from '../components/icons'
import { useKeptState } from '../keptPlace'
import { useMessages, useTellIfGone } from '../messages'
import { postOnce } from '../postOnce'
import { chorePageFromList } from '../stats/chorePage'
import { CategoryArt } from './ChoreArt'
import { groupByCategory } from './groupByCategory'
import LogFormSheet from './LogFormSheet'
import LogSheet from './LogSheet'
import { pointsLabel } from './points'
import { byLastLog, dayKey, lastDoneText, makeTimeFormat } from './time'
import UndoButton from './UndoButton'
import { useToday } from './useToday'

// After a log or an undo, "Log" ignores taps in this time, so quick taps send
// one log. Undo is there for a tap that was not meant.
const TAP_PAUSE_MS = 1000

// usualTasks: your usual chores, in their order. They show twice: on top, and
// in their category. user: the person who looks. onLogged gets the API's
// answer to a log. onListChanged loads the list again: someone added an option
// in the log sheet, or a chore turned out to be gone.
export default function ChoreList({ tasks, usualTasks, user, onLogged, onUndone, onListChanged }) {
  // 'all', 'stale' (not done in a while), or the id of a group.
  const [view, setView] = useKeptState('view', 'all')
  const todayKey = useToday(user.group.timeZone)
  const rowProps = { user, todayKey, onLogged, onUndone, onListChanged }

  const groups = groupByCategory(tasks)
  const views = [
    { id: 'all', name: 'All' },
    { id: 'stale', name: 'Not done in a while' },
    ...(groups.length > 1 ? groups : []),
  ]
  // A picked category that is gone after a reload shows all of them again.
  const picked = views.find((item) => item.id === view) ?? views[0]
  const shownGroups = picked.id === 'all' ? groups : [picked]
  const showUsual = picked.id === 'all' && usualTasks.length > 0
  // With no categories at all, an "Other" heading says nothing.
  const hasCategories = groups.length > 1 || groups[0].id !== 'none'

  return (
    <div className="mt-3 space-y-3">
      {tasks.length > 1 && <ViewPicker views={views} picked={picked} onPick={setView} />}
      {showUsual && (
        <section>
          <CategoryHeading name="Your usual" />
          <ChoreRows tasks={usualTasks} rowProps={rowProps} />
        </section>
      )}
      {picked.id === 'stale' && <StaleChores tasks={tasks} rowProps={rowProps} />}
      {picked.id !== 'stale' &&
        shownGroups.map((group) => (
          <section key={group.id}>
            {hasCategories && <CategoryHeading name={group.name} />}
            {!hasCategories && showUsual && <CategoryHeading name="All chores" />}
            <ChoreRows tasks={group.tasks} rowProps={rowProps} />
          </section>
        ))}
    </div>
  )
}

// showLastDone: "Last done 12 days ago" on the line of the points.
function ChoreRows({ tasks, rowProps, showLastDone = false }) {
  return (
    <ul className="divide-y-2 divide-ink/15">
      {tasks.map((task) => (
        <ChoreRow key={task.id} task={task} showLastDone={showLastDone} {...rowProps} />
      ))}
    </ul>
  )
}

// The order is the one from when the list opened: a log here moves no row.
function StaleChores({ tasks, rowProps }) {
  const [loggedAtStart] = useState(() => new Map(tasks.map((task) => [task.id, task.lastLoggedAt])))
  const order = byLastLog(
    tasks.map(({ id, lastLoggedAt }) => ({
      id,
      lastLoggedAt: loggedAtStart.has(id) ? loggedAtStart.get(id) : lastLoggedAt,
    })),
  )
  return (
    <section>
      <h2 className="font-marker text-xl font-bold">Not done in a while</h2>
      <ChoreRows
        tasks={order.map(({ id }) => tasks.find((task) => task.id === id))}
        rowProps={rowProps}
        showLastDone
      />
    </section>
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

// A fold: a row that says what shows, and a chevron at the side. A tap opens
// the buttons, which wrap onto more lines. They stay open after a pick, so you
// can look through them one by one.
function ViewPicker({ views, picked, onPick }) {
  const [open, setOpen] = useKeptState('viewsOpen', false)
  const buttonsId = useId()

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={buttonsId}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left font-marker text-xl font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
      >
        <span className="min-w-0 break-words">Show: {picked.name}</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`size-7 shrink-0 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round] transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9 L12 15 L18 9" />
        </svg>
      </button>
      <fieldset id={buttonsId} hidden={!open} className="mt-2">
        <legend className="sr-only">Show chores</legend>
        <div className="flex flex-wrap gap-1.5">
          {views.map((view) => (
            <label key={view.id} className="choice max-w-full px-2.5 py-1 font-marker break-words">
              <input
                type="radio"
                name="view"
                checked={picked.id === view.id}
                onChange={() => onPick(view.id)}
                className="sr-only"
              />
              {view.name}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

// The last log of the chore, when it was today: { name, time, times }, with
// "You" or a name, the time ("18:16") and how often it was done today by
// everyone. Else null.
function lastDoneToday(task, user, todayKey) {
  if (!task.lastLoggedAt || !task.lastLoggedBy) {
    return null
  }
  const { timeZone } = user.group
  const loggedAt = new Date(task.lastLoggedAt)
  if (dayKey(loggedAt, timeZone) !== todayKey) {
    return null
  }
  return {
    name: task.lastLoggedBy.id === user.id ? 'You' : task.lastLoggedBy.username,
    time: makeTimeFormat(undefined, timeZone).format(loggedAt),
    times: task.timesToday,
  }
}

function ChoreRow({ task, showLastDone, user, todayKey, onLogged, onUndone, onListChanged }) {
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
  const detailId = useId()
  const doneToday = lastDoneToday(task, user, todayKey)
  const { showBriefly, showProblem } = useMessages()
  const tellIfGone = useTellIfGone()
  const logButton = useRef(null)
  const sideBox = useRef(null)
  // The time of the last log or undo that worked.
  const changedAt = useRef(0)

  // Shows Undo for a log, or takes Undo away with null. The button that is
  // there now goes away: if it has the focus, the focus goes to Log.
  function changeSideButton(log) {
    if (sideBox.current?.contains(document.activeElement)) {
      logButton.current.focus({ preventScroll: true })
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
      const answer = await postOnce(`/tasks/${task.id}/complete`, body)
      changedAt.current = Date.now()
      setSending(false)
      changeSideButton(answer.completion)
      onLogged(answer)
      return true
    } catch (logError) {
      setSending(false)
      if (logError.status === 404) {
        // Gone: the row goes away with the next list, so the reason is on top.
        setSheetOpen(false)
        showProblem(`Could not log ${task.name}. ${logError.message}`)
      } else {
        setError(logError.message)
        tellIfGone(`Could not log ${task.name}.`, logError)
      }
      // The list shows what is true now: an option that is gone, or a log that
      // was saved when only the answer got lost.
      onListChanged()
      return false
    }
  }

  async function handleUndo() {
    if (busy) {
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
      if (undoError.status === 404) {
        changeSideButton(null)
        showBriefly(undoError.message)
        onListChanged()
      } else {
        setError(undoError.message)
        setFailedUndos((count) => count + 1)
        tellIfGone(`Could not undo ${task.name}.`, undoError)
      }
    }
    setUndoing(false)
  }

  function openSheet() {
    if (busy) {
      return
    }
    setError(null)
    setSheetOpen(true)
  }

  // The sheet gives the focus back to the button that opened it, but Undo
  // takes the place of "⋯": then the focus goes to Log.
  async function handleSheetLog(body) {
    if (await logNow(body)) {
      flushSync(() => setSheetOpen(false))
      if (document.activeElement === document.body) {
        logButton.current?.focus({ preventScroll: true })
      }
    }
  }

  function closeSheet() {
    setSheetOpen(false)
    setError(null)
  }

  const sheetProps = {
    task,
    timeZone: user.group.timeZone,
    sending,
    error,
    onClose: closeSheet,
  }

  return (
    <li className="py-1">
      {/* A link and two buttons side by side, not one inside the other:
          screen readers and keyboards can't use a button inside a link. */}
      <div className="flex items-center gap-2">
        <Link
          {...chorePageFromList(task)}
          className="-ml-3 min-h-11 min-w-0 flex-1 rounded-lg py-2 pl-3 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
        >
          <span className="flex items-center">
            <span className="min-w-0 font-marker text-lg font-bold break-words">{task.name}</span>
            <ForwardIcon />
          </span>{' '}
          {/* One line of fixed height, so the row keeps its height when the
              list loads again. With under 8rem left for who and when, that
              part wraps onto the line and the points go out of view. */}
          <span
            id={detailId}
            className="relative flex h-lh flex-wrap-reverse content-end gap-x-3 overflow-hidden whitespace-nowrap text-muted"
          >
            <span>
              {showLastDone
                ? lastDoneText(task.lastLoggedAt, user.group.timeZone)
                : pointsLabel(task)}
            </span>
            {doneToday && !showLastDone && <DoneToday {...doneToday} />}
          </span>
        </Link>
        <button
          ref={logButton}
          type="button"
          onClick={opensSheet ? openSheet : () => logNow({})}
          aria-disabled={busy}
          aria-label={`Log ${task.name}`}
          aria-describedby={detailId}
          aria-haspopup={opensSheet ? 'dialog' : undefined}
          className="min-h-11 rounded-lg bg-marker px-4 font-bold text-on-marker focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker aria-disabled:opacity-60"
        >
          Log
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
              onClick={openSheet}
              aria-label={`More for ${task.name}`}
              aria-haspopup="dialog"
              className="button-outline size-11 px-0 text-xl leading-none"
            >
              ⋯
            </button>
          )}
        </div>
      </div>
      <div className="relative">
        {/* An open sheet shows the error itself. */}
        <ErrorMessage text={sheetOpen ? null : error} className="mt-2" />
      </div>
      {sheetOpen && task.hasOptions && (
        <LogSheet {...sheetProps} onPick={handleSheetLog} onOptionAdded={onListChanged} />
      )}
      {sheetOpen && !task.hasOptions && <LogFormSheet {...sheetProps} onLog={handleSheetLog} />}
    </li>
  )
}

// "✓ You, 18:16", and "2× today" when it was done more than once today. The
// word "today" goes out of view when the line is full. Then a long name is
// cut, never the time or the count.
function DoneToday({ name, time, times }) {
  const done = times > 1 ? `done ${times} times today, last by` : 'done today by'
  return (
    <>
      <span className="sr-only">
        , {done} {name} at {time}
      </span>
      <span
        aria-hidden="true"
        className="flex h-lh min-w-0 flex-1 basis-32 flex-wrap gap-x-1 overflow-hidden"
      >
        <span className="flex max-w-full items-center gap-1">
          <svg
            viewBox="0 0 24 24"
            className="size-4 shrink-0 fill-none stroke-tick stroke-[3.5] [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d="M4 13 L9.5 18.5 L20 6" />
          </svg>
          <span className="truncate">{name}</span>
          <span className="-ml-1">, {time}</span>
          {times > 1 && <span className="ml-1 font-bold text-ink">{times}×</span>}
        </span>
        {times > 1 && <span className="font-bold text-ink">today</span>}
      </span>
    </>
  )
}
