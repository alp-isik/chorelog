// One chore in the list. A tap on its name opens its page. Only the round check logs
// (LogButton): 1, now, and more taps in the next second are ignored. "⋯" opens LogSheet for
// an amount, an earlier day, a note or a name, and to take back your own log of today. A chore with a list or a required note
// has no default, so its check opens LogSheet. After a log, Undo takes the
// place of "⋯" until its time is up. A chore that was done today shows who did
// it, and when or how often, on the line of the points.

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { isAdmin } from '../auth/roles'
import { MoreIcon, TickIcon } from '../components/icons'
import { loggedText } from '../logbook/logMessages'
import LogSheet from '../logsheet/LogSheet'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages, useTellIfGone } from '../messages/messages'
import { chorePageFromList } from '../stats/chorePage'
import { dayKey, lastDoneText, makeTimeFormat } from '../time/time'
import { pointsFor, pointsLabel } from './chorePoints'
import LogButton from './LogButton'
import { isNoAnswer, sendLog, useNotLogged } from './notLogged'
import UndoButton from './UndoButton'

// After a log or an undo, the check ignores taps in this time, so quick taps send
// one log. Undo is there for a tap that was not meant.
const TAP_PAUSE_MS = 1000

// Who did the chore today: { name, time, times, people }, or null. name: "You" or the name of
// the last person. time: when that was ("18:16"). times: how often, by everyone. people:
// ["Linn 2", "Jonas 1"], most first.
function doneTodayBy(task, user, todayKey) {
  if (!task.lastLoggedAt || !task.lastLoggedBy) {
    return null
  }
  const { timeZone } = user.group
  const loggedAt = new Date(task.lastLoggedAt)
  if (dayKey(loggedAt, timeZone) !== todayKey) {
    return null
  }
  const nameOf = (person) => (person.id === user.id ? 'You' : person.username)
  return {
    name: nameOf(task.lastLoggedBy),
    time: makeTimeFormat(undefined, timeZone).format(loggedAt),
    times: task.peopleToday.reduce((total, person) => total + person.times, 0),
    people: task.peopleToday.map((person) => `${nameOf(person)} ${person.times}`),
  }
}

// Your own last log of the chore, for Undo in the log sheet, or null when it is not of today
// any more: a page can stay open past midnight.
function myLogOfToday(task, user, todayKey) {
  const log = task.myLogToday
  if (!log || dayKey(new Date(log.completedAt), user.group.timeZone) !== todayKey) {
    return null
  }
  return log
}

// user, onLogged, onUndone, onListChanged, newTaskId, onNewShown: see ChoreList.
export default function ChoreRow({
  task,
  showLastDone,
  user,
  todayKey,
  onLogged,
  onUndone,
  onListChanged,
  newTaskId,
  onNewShown,
}) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [error, setError] = useActionError()
  // The log that Undo takes back, or null when its time is up.
  const [lastLog, setLastLog] = useState(null)
  const [undoing, setUndoing] = useState(false)
  // Each undo that fails starts the countdown again, so there is time to
  // read the error and try once more.
  const [failedUndos, setFailedUndos] = useState(0)
  // Each log of this row that failed: its words come into view.
  const [failedLogs, setFailedLogs] = useState(0)
  const opensSheet = task.hasOptions || task.requiresComment
  const detailId = useId()
  const doneToday = doneTodayBy(task, user, todayKey)
  const myLog = myLogOfToday(task, user, todayKey)
  const { showBriefly, showProblem } = useMessages()
  const tellIfGone = useTellIfGone()
  // Your log that is on its way or got no answer, or null.
  const notLogged = useNotLogged(user, task, { sheetOpen, onSaved: handleSavedBefore })
  const sending = notLogged?.isOnItsWay === true
  const busy = sending || undoing
  const tryAgainWords = sending ? 'Logging…' : 'Try again'
  const isNew = task.id === newTaskId
  const nameLink = useRef(null)
  const logButton = useRef(null)
  const sideBox = useRef(null)
  const errorBox = useRef(null)
  // The time of the last log or undo that worked, also a log that another row or tab sent.
  const changedAt = useRef(0)
  const wasSending = useRef(false)

  const handleNew = useEffectEvent(() => {
    nameLink.current.focus({ preventScroll: true })
    nameLink.current.scrollIntoView({ block: 'center' })
    onNewShown()
  })

  useEffect(() => {
    if (isNew) {
      handleNew()
    }
  }, [isNew])

  const isWaiting = notLogged !== null
  useEffect(() => {
    if (wasSending.current && !isWaiting) {
      changedAt.current = Date.now()
    }
    wasSending.current = sending
  }, [sending, isWaiting])

  // Only in the row that was tapped: the same chore can stand in another place of the list too.
  useEffect(() => {
    if (failedLogs > 0 && !sheetOpen) {
      errorBox.current.scrollIntoView({ block: 'nearest' })
    }
  }, [failedLogs, sheetOpen])

  // Shows Undo for a log, or takes Undo away with null. The button that is
  // there now goes away: if it has the focus, the focus goes to the check.
  function changeSideButton(log) {
    if (sideBox.current?.contains(document.activeElement)) {
      logButton.current.focus({ preventScroll: true })
    }
    setLastLog(log)
  }

  function tryAgainHasFocus() {
    return errorBox.current?.contains(document.activeElement) === true
  }

  // The API has the log after all. "Try again" goes away now.
  function handleSavedBefore(answer) {
    if (tryAgainHasFocus()) {
      logButton.current.focus({ preventScroll: true })
    }
    showBriefly(loggedText(answer, user))
  }

  // One tap: logs 1, now, or what a sheet sends. While a log is not logged, each tap is the
  // second try of that one. Its words stay until the answer is there, so nothing jumps. Returns
  // true when the log worked.
  async function logNow(body) {
    if (busy || Date.now() - changedAt.current < TAP_PAUSE_MS) {
      return false
    }

    const isTryAgain = tryAgainHasFocus()
    // Not when the person went to something else while the log was on its way.
    const leaveTryAgain = () => {
      if (isTryAgain && (tryAgainHasFocus() || document.activeElement === document.body)) {
        logButton.current.focus({ preventScroll: true })
      }
    }
    setError(null)
    try {
      const answer = await sendLog(user, task, body)
      leaveTryAgain()
      changeSideButton(answer.completion)
      onLogged(answer)
      return true
    } catch (logError) {
      setFailedLogs((count) => count + 1)
      if (logError.status === 404) {
        // Gone: the row goes away with the next list, so the reason is on top.
        setSheetOpen(false)
        showProblem(`Could not log ${task.name}. ${logError.message}`)
      } else {
        // With no answer, the row says "Not logged".
        if (!isNoAnswer(logError)) {
          leaveTryAgain()
          setError(actionError(logError))
        }
        tellIfGone(`Could not log ${task.name}.`, logError)
      }
      // The list shows what is true now, such as an option that is gone.
      onListChanged()
      return false
    }
  }

  // From the row, for the log that was just made, or from the log sheet, for one of earlier
  // today. Returns true when the log is gone.
  async function undo(log) {
    if (busy) {
      return false
    }

    setError(null)
    setUndoing(true)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      changedAt.current = Date.now()
      onUndone(log)
    } catch (undoError) {
      if (undoError.status !== 404) {
        setError(actionError(undoError))
        setFailedUndos((count) => count + 1)
        setUndoing(false)
        tellIfGone(`Could not undo ${task.name}.`, undoError)
        return false
      }
      // Someone took it back already.
      showBriefly(undoError.message)
      onListChanged()
    }
    setUndoing(false)
    if (lastLog?.id === log.id) {
      changeSideButton(null)
    }
    return true
  }

  function openSheet() {
    if (busy) {
      return
    }
    setError(null)
    setSheetOpen(true)
  }

  // The sheet gives the focus back to the button that opened it, but Undo
  // takes the place of "⋯": then the focus goes to the check.
  function closeSheetWhenDone() {
    flushSync(() => setSheetOpen(false))
    if (document.activeElement === document.body) {
      logButton.current?.focus({ preventScroll: true })
    }
  }

  async function handleSheetLog(body) {
    if (await logNow(body)) {
      closeSheetWhenDone()
    }
  }

  // The log in the list of chores has no points and no id of its name.
  async function handleSheetUndo() {
    const option = task.options.find(({ label }) => label === myLog.option?.label) ?? null
    const pointsEarned = pointsFor(task, option, myLog.quantity)
    if (await undo({ ...myLog, task, pointsEarned })) {
      closeSheetWhenDone()
    }
  }

  function closeSheet() {
    setSheetOpen(false)
    setError(null)
  }

  return (
    <li className="@container py-1">
      {/* A link and two buttons side by side, not one inside the other:
          screen readers and keyboards can't use a button inside a link. With large text the
          buttons go under the name: it has no room beside them. */}
      <div className="flex flex-wrap items-center gap-x-2">
        <Link
          ref={nameLink}
          {...chorePageFromList(task)}
          className="-ml-3 min-h-11 min-w-0 flex-1 @max-[14rem]:basis-full rounded-lg py-2 pl-3 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
        >
          <span className="block font-marker text-lg font-bold break-words">{task.name}</span>{' '}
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
        {/* Always the same size, also when empty: the names have the same room, and nothing
            in the row moves when Undo comes and goes. */}
        <div ref={sideBox} className="ml-auto size-11 shrink-0">
          {lastLog && (
            <UndoButton
              choreName={task.name}
              countdownKey={`${lastLog.id}-${failedUndos}`}
              undoing={undoing}
              disabled={busy}
              onUndo={() => undo(lastLog)}
              onTimeUp={() => changeSideButton(null)}
            />
          )}
          {!lastLog && !opensSheet && (
            <button
              type="button"
              onClick={openSheet}
              aria-label={`More for ${task.name}`}
              aria-haspopup="dialog"
              title={myLog ? 'Undo, another day, amount or note' : 'Another day, amount or note'}
              className="button-icon button-icon-quiet"
            >
              <MoreIcon />
            </button>
          )}
        </div>
        <LogButton
          ref={logButton}
          choreName={task.name}
          describedBy={detailId}
          opensSheet={opensSheet}
          sending={sending}
          disabled={busy}
          log={lastLog}
          onTap={opensSheet ? openSheet : () => logNow(notLogged?.body ?? {})}
        />
      </div>
      {/* An open sheet shows both errors itself. While "Try again" waits for its answer, the
          words keep their room, and a screen reader reads them again after a new error. */}
      <div ref={errorBox} className="relative flex flex-wrap items-center gap-x-3">
        <ErrorMessage
          text={sheetOpen ? null : notLogged?.text}
          comesIntoView={false}
          className={`mt-2 ${sending ? 'invisible' : ''}`}
        />
        {notLogged?.text && !sheetOpen && (
          <button
            type="button"
            onClick={() => logNow(notLogged.body)}
            aria-label={`${tryAgainWords} ${task.name}`}
            aria-disabled={busy}
            className="button-outline mt-2 min-h-11"
          >
            {tryAgainWords}
          </button>
        )}
      </div>
      <div className="relative">
        <ErrorMessage text={sheetOpen ? null : error?.text} className="mt-2" />
      </div>
      {sheetOpen && (
        <LogSheet
          task={task}
          timeZone={user.group.timeZone}
          start={notLogged?.asLog}
          canEdit={isAdmin(user)}
          sending={sending}
          error={sending ? null : (error?.text ?? notLogged?.text)}
          onLog={handleSheetLog}
          myLog={myLog}
          undoing={undoing}
          onUndo={handleSheetUndo}
          onListChanged={onListChanged}
          onClose={closeSheet}
        />
      )}
    </li>
  )
}

// "✓ You, 18:16", and "2× today" when you did it twice. When more people did it: "✓ 3× today:
// Linn 2, Jonas 1".
function DoneToday({ people, ...last }) {
  return people.length > 1 ? (
    <DoneByMore people={people} times={last.times} />
  ) : (
    <DoneByOne {...last} />
  )
}

// The names need more room than one name with a time: when they do not fit, the points go out
// of view. Then the end of the names is cut.
function DoneByMore({ people, times }) {
  const names = people.join(', ')
  return (
    <>
      <span className="sr-only">
        , done {times} times today: {names}
      </span>
      <span aria-hidden="true" className="flex max-w-full min-w-0 items-center gap-1">
        <span className="text-tick">
          <TickIcon />
        </span>
        <span className="truncate">
          <span className="font-bold text-ink">{times}× today:</span> {names}
        </span>
      </span>
    </>
  )
}

// The word "today" goes out of view when the line is full. Then a long name is cut, never the
// time or the count.
function DoneByOne({ name, time, times }) {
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
          <span className="text-tick">
            <TickIcon />
          </span>
          <span className="truncate">{name}</span>
          <span className="-ml-1">, {time}</span>
          {times > 1 && <span className="ml-1 font-bold text-ink">{times}×</span>}
        </span>
        {times > 1 && <span className="font-bold text-ink">today</span>}
      </span>
    </>
  )
}
