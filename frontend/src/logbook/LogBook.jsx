// Logs, newest first, with a heading for each day (in the household's time zone) and "Show more" for
// older ones. In edit mode, the ticked logs are removed together (RemovePicked), and your own log can
// also move to another day or be removed with its pencil (LogRow), and then be logged again
// (LogAgainRow).

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest, isNoAnswer } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { useFetch } from '../api/useFetch'
import { useIsGone } from '../browser/useIsGone'
import { cardHeight, sidesOf } from '../layout/cardSides'
import '../layout/room-cards.css'
import { FoldIcon } from '../components/icons'
import { isLogDay } from '../logsheet/logInput'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages, useTellIfGone } from '../messages/messages'
import { useHome } from '../rooms/useHome'
import { dayHeading, dayKey } from '../time/time'
import { canRemove, isTheirs } from './canRemove'
import LogAgainRow from './LogAgainRow'
import './log-days.css'
import { movedText, removedPickedText } from './logMessages'
import LogRow from './LogRow'
import { removeLog } from './removeLog'
import RemovePicked from './RemovePicked'
import { withLog } from './useLogPages'

// [{ day: '2026-12-18', logs }], in the order of the logs.
function groupByDay(logs, timeZone) {
  const groups = []
  for (const log of logs) {
    const day = dayKey(new Date(log.completedAt), timeZone)
    if (groups.at(-1)?.day !== day) {
      groups.push({ day, logs: [] })
    }
    groups.at(-1).logs.push(log)
  }
  return groups
}

// pages: what useLogPages returns, loaded. members: for their colors. heading: the ref of the
// heading over the list. DayHeading: 'h2' or 'h3', one level under that heading. empty: what
// shows when there are no logs. canEdit: the list has the pencil. keepsRoom: this person may change
// some of the logs. editing: edit mode is on, and those show their button. onChanged runs after
// a remove, a new day and a new log.
// inCards: each day is a card, in two columns on a wide window.
// holds(log): false for a log of a day that this list does not show.
export default function LogBook({
  pages,
  user,
  members,
  heading,
  DayHeading,
  showChore = false,
  empty,
  canEdit,
  keepsRoom,
  editing,
  onChanged,
  inCards = false,
  holds = () => true,
}) {
  const { logs, hasMore } = pages
  const { timeZone } = user.group
  const [error, setError] = useActionError()
  const [moreError, setMoreError] = useActionError()
  const [loadingMore, setLoadingMore] = useState(false)
  const [busyId, setBusyId] = useState(null)
  // The log with the open form or question: { id, part }, with part 'day' or 'remove' (LogRow).
  const [openRow, setOpenRow] = useState(null)
  // Your own log that was removed just now: its place offers to log it again.
  const [removedLog, setRemovedLog] = useState(null)
  // The ids of the logs with a tick, in the order of the taps. A log that is gone meanwhile does not count.
  const [pickedIds, setPickedIds] = useState([])
  const picked = logs.filter((log) => pickedIds.includes(log.id) && canRemove(log, user))
  // Loaded when edit mode starts, so after a remove the button is there at once.
  const chores = useFetch(editing || removedLog ? '/tasks' : null)
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()
  const home = useHome()
  const rows = useRef({})
  const isGone = useIsGone()

  const taskOf = (log) => chores.data?.tasks.find((task) => task.id === log.task.id)
  const againTask = removedLog && taskOf(removedLog)
  const shownLogs = againTask ? withLog(logs, removedLog) : logs

  // The crossed-out pencil takes an open form or question along. React draws again at once, before
  // anything of this one shows.
  if (!editing && openRow !== null) {
    setOpenRow(null)
    setError(null)
  }
  if (!editing && pickedIds.length > 0) {
    setPickedIds([])
  }
  // Edit mode also ends when no log is left to remove: then the offer stays.
  if (!editing && canEdit && removedLog !== null) {
    setRemovedLog(null)
  }

  // An archived chore can't be logged either: it is not in the list of chores (againTask).
  function canLogAgain(log) {
    const day = dayKey(new Date(log.completedAt), timeZone)
    return log.user.id === user.id && isLogDay(day, timeZone)
  }

  // The focus goes to a log when the button that had it is gone, so the keyboard goes on from
  // that place in the list. A late answer leaves it alone when the person picked another list.
  function focusLog(log) {
    if (isGone.current) {
      return
    }
    const row = rows.current[log?.id] ?? heading.current
    row?.focus({ preventScroll: true })
  }

  async function deleteLog(log) {
    if (busyId !== null) {
      return
    }
    setError(null)
    setBusyId(log.id)
    try {
      takeOut(log, await removeLog(log, user, home))
    } catch (deleteError) {
      setError({ logId: log.id, ...actionError(deleteError) })
      tellIfGone(`Could not remove ${log.task.name}.`, deleteError)
    }
    setBusyId(null)
  }

  async function moveLog(log, day) {
    if (busyId !== null) {
      return
    }
    setError(null)
    setBusyId(log.id)
    try {
      const body = { day }
      const answer = await apiRequest(`/completions/${log.id}`, { method: 'PATCH', body })
      putOnNewDay(log, answer.completion)
    } catch (moveError) {
      if (moveError.status === 404) {
        takeGoneOut(log, moveError.message)
      } else {
        setError({ logId: log.id, ...actionError(moveError) })
        tellIfGone(`Could not move ${log.task.name}.`, moveError)
      }
      // It may be saved all the same.
      if (isNoAnswer(moveError)) {
        pages.reload()
        onChanged?.()
      }
    }
    setBusyId(null)
  }

  function neighborOf(log) {
    const index = logs.indexOf(log)
    return logs[index + 1] ?? logs[index - 1]
  }

  function putOnNewDay(log, moved) {
    flushSync(() => {
      setOpenRow(null)
      pages.move(moved, holds(moved))
    })
    // Its new place can be in another list, or behind "Show more".
    focusLog(rows.current[moved.id] ? moved : neighborOf(log))
    showBriefly(movedText(moved, home, timeZone))
    chores.reload()
    onChanged?.()
  }

  // Someone else removed it already.
  function takeGoneOut(log, text) {
    flushSync(() => {
      setOpenRow(null)
      pages.remove(log)
    })
    focusLog(neighborOf(log))
    showBriefly(text)
    onChanged?.()
  }

  function takeOut(log, text) {
    const offersAgain = canLogAgain(log)
    flushSync(() => {
      setOpenRow(null)
      setRemovedLog(offersAgain ? log : null)
      pages.remove(log)
    })
    focusLog(offersAgain && taskOf(log) ? log : neighborOf(log))
    showBriefly(text)
    // The sheet says when each dish was logged last: not the removed log.
    chores.reload()
    onChanged?.()
  }

  function togglePick(log) {
    if (busyId !== null) {
      return
    }
    setPickedIds((ids) =>
      ids.includes(log.id) ? ids.filter((id) => id !== log.id) : [...ids, log.id],
    )
  }

  function takePickedOut(removed) {
    // The focus stays near the last tap.
    const lastPicked = removed.find((log) => log.id === pickedIds.at(-1)) ?? removed.at(-1)
    const index = logs.indexOf(lastPicked)
    const stays = (log) => !removed.includes(log)
    const neighbor = logs.slice(index).find(stays) ?? logs.slice(0, index).findLast(stays)
    flushSync(() => {
      setOpenRow(null)
      setRemovedLog(null)
      setPickedIds([])
      for (const log of removed) {
        pages.remove(log)
      }
    })
    focusLog(neighbor)
    showBriefly(removedPickedText(removed, user, home))
    chores.reload()
    onChanged?.()
  }

  function handleLoggedAgain(log) {
    flushSync(() => {
      setRemovedLog(null)
      if (holds(log)) {
        pages.add(log)
      }
    })
    focusLog(log)
    onChanged?.()
  }

  function handleAgainFailed() {
    chores.reload()
    pages.reload()
    onChanged?.()
  }

  function openPart(log, part) {
    setError(null)
    setOpenRow({ id: log.id, part })
  }

  function closePart() {
    setError(null)
    setOpenRow(null)
  }

  async function showMore() {
    if (loadingMore) {
      return
    }
    setMoreError(null)
    setLoadingMore(true)
    try {
      focusLog(await pages.loadMore())
    } catch (loadError) {
      setMoreError(actionError(loadError))
    }
    setLoadingMore(false)
  }

  // Why some logs have no button in edit mode, or null.
  function noButtonText() {
    const theirs = logs.filter((log) => isTheirs(log, user))
    if (theirs.length > 0 && !theirs.some((log) => canRemove(log, user))) {
      return 'Logs older than 30 days stay.'
    }
    if (theirs.length === logs.length) {
      return null
    }
    const more = theirs.length === 0 ? ' "Show more" has the older ones.' : ''
    return `You can change only your own logs.${more}`
  }

  const days = groupByDay(shownLogs, timeZone)
  const sides = inCards ? sidesOf(days.map((group) => cardHeight(group.logs.length))) : []

  return (
    <>
      {shownLogs.length === 0 && !hasMore && empty}
      {editing && noButtonText() && <p className="mt-4 text-muted">{noButtonText()}</p>}
      <div className={inCards ? 'room-cards' : 'log-days'}>
        {days.map((group, index) => (
          <section
            key={group.day}
            data-side={sides[index]}
            className={inCards ? 'page-card room-card' : 'mt-section'}
          >
            <div className={inCards ? 'card-head' : undefined}>
              <DayHeading
                className={inCards ? 'card-title day-title' : 'font-marker text-xl font-bold'}
              >
                {dayHeading(group.day, timeZone)}
              </DayHeading>
            </div>
            <ul className="@container divide-y-2 divide-ink/15">
              {group.logs.map((log) => {
                const setRow = (row) => {
                  rows.current[log.id] = row
                }
                if (log === removedLog) {
                  return (
                    <LogAgainRow
                      key={log.id}
                      ref={setRow}
                      log={log}
                      task={againTask}
                      user={user}
                      onLogged={handleLoggedAgain}
                      onFailed={handleAgainFailed}
                      onListChanged={chores.reload}
                    />
                  )
                }
                return (
                  <LogRow
                    key={log.id}
                    ref={setRow}
                    log={log}
                    user={user}
                    members={members}
                    showChore={showChore}
                    keepsRoom={keepsRoom}
                    editing={editing}
                    open={openRow?.id === log.id ? openRow.part : null}
                    busy={busyId !== null}
                    canLogAgain={canLogAgain(log) && Boolean(taskOf(log))}
                    isPicked={pickedIds.includes(log.id)}
                    onPick={() => togglePick(log)}
                    error={error?.logId === log.id ? error.text : null}
                    onOpen={(part) => openPart(log, part)}
                    onCancel={closePart}
                    onMove={(day) => moveLog(log, day)}
                    onDelete={() => deleteLog(log)}
                  />
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="relative">
        <ErrorMessage text={moreError?.text} className="mt-4" />
      </div>
      {hasMore && (
        <button
          type="button"
          onClick={showMore}
          aria-disabled={loadingMore}
          className="button-text mx-auto mt-4"
        >
          {loadingMore ? 'Loading…' : 'Show more'}
          <FoldIcon open={false} />
        </button>
      )}
      {editing && keepsRoom && (
        <RemovePicked
          picked={picked}
          user={user}
          busy={busyId !== null}
          onBusy={(isBusy) => setBusyId(isBusy ? 'picked' : null)}
          onRemoved={takePickedOut}
        />
      )}
    </>
  )
}
