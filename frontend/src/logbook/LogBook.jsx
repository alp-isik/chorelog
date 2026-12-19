// Logs, newest first, with a heading for each day (in the household's time
// zone) and "Show more" for older ones. For 30 days after a log was typed
// in, its maker and an admin can take it back: to fix a wrong log, remove it
// and log it again. Your own log of the last 24 hours has Undo, one tap. The
// others have Remove, which asks first: an old log is rarely a misclick. The
// API checks the same rules, but knows no confirm.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import { isAdmin } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { TrashIcon, UndoIcon } from '../components/icons'
import { useMessages, useTellIfGone } from '../messages'
import PersonMark from '../people/PersonMark'
import { dayInText, removedText, undoneText } from '../tasks/logMessages'
import { earnedLabel } from '../tasks/points'
import { dayHeading, dayKey, hasRealTime, makeTimeFormat } from '../tasks/time'

const DAY_MS = 24 * 60 * 60 * 1000
const UNDO_WINDOW_MS = DAY_MS
// The same as REMOVE_DAYS in the API (backend/services/completion.js).
const REMOVE_WINDOW_MS = 30 * DAY_MS

function isYoungerThan(log, windowMs) {
  return Date.now() - new Date(log.createdAt).getTime() < windowMs
}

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

// What was done: "Dishes", "Make dinner: Tacos ×3". On a chore's own page
// its name says nothing new: "Tacos ×3".
function whatText(log, showChore) {
  const names = [showChore && log.task.name, log.option?.label].filter(Boolean)
  const amount = log.quantity > 1 ? ` ×${log.quantity}` : ''
  return `${names.join(': ')}${amount}`
}

// 'Remove Mia's "Dishes" from yesterday? They lose 4 pts.'
function removeQuestion(log, isMine, timeZone) {
  const day = dayInText(dayKey(new Date(log.completedAt), timeZone), timeZone)
  const whose = isMine ? 'your' : `${log.user.username}'s`
  const question = `Remove ${whose} "${log.task.name}" from ${day}?`
  if (log.pointsEarned === 0) {
    return question
  }
  return `${question} ${isMine ? 'You' : 'They'} lose ${log.pointsEarned} pts.`
}

// pages: what useLogPages returns, loaded. members: the people in the
// household, for their colors. heading: the ref of the heading over the
// list. DayHeading: 'h2' or 'h3', one level under that heading. empty: what
// shows when there are no logs. onRemoved runs after an undo or a remove.
export default function LogBook({
  pages,
  user,
  members,
  heading,
  DayHeading,
  showChore = false,
  empty,
  onRemoved,
}) {
  const { logs, hasMore } = pages
  const { timeZone } = user.group
  const [error, setError] = useState(null)
  const [moreError, setMoreError] = useState(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()
  const rows = useRef({})
  const removeButtons = useRef({})

  const timeFormat = makeTimeFormat(undefined, timeZone)

  // The focus goes to a log when the button that had it is gone, so the
  // keyboard goes on from that place in the list.
  function focusLog(log) {
    const row = rows.current[log?.id] ?? heading.current
    row?.focus({ preventScroll: true })
  }

  async function deleteLog(log, text) {
    if (deletingId !== null) {
      return
    }
    setError(null)
    setDeletingId(log.id)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      takeOut(log, text)
    } catch (deleteError) {
      // Someone else removed it already: it goes here too.
      if (deleteError.status === 404) {
        takeOut(log, deleteError.message)
      } else {
        setError({ logId: log.id, text: deleteError.message })
        tellIfGone(`Could not remove ${log.task.name}.`, deleteError)
      }
    }
    setDeletingId(null)
  }

  function takeOut(log, text) {
    const index = logs.indexOf(log)
    flushSync(() => {
      setConfirmId(null)
      pages.remove(log)
    })
    focusLog(logs[index + 1] ?? logs[index - 1])
    showBriefly(text)
    onRemoved?.()
  }

  function openConfirm(log) {
    setError(null)
    setConfirmId(log.id)
  }

  // Back to the Remove button that opened the confirm.
  function cancelRemove(log) {
    setError(null)
    setConfirmId(null)
    removeButtons.current[log.id].focus()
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
      setMoreError(loadError.message)
    }
    setLoadingMore(false)
  }

  return (
    <>
      {logs.length === 0 && !hasMore && empty}
      {groupByDay(logs, timeZone).map((group) => (
        <section key={group.day} className="mt-6">
          <DayHeading className="font-marker text-xl font-bold">
            {dayHeading(group.day, timeZone)}
          </DayHeading>
          <ul className="divide-y-2 divide-ink/15">
            {group.logs.map((log) => {
              const isMine = log.user.id === user.id
              const canUndo = isMine && isYoungerThan(log, UNDO_WINDOW_MS)
              const canRemove =
                !canUndo && (isMine || isAdmin(user)) && isYoungerThan(log, REMOVE_WINDOW_MS)
              const doneAt = new Date(log.completedAt)
              const time = hasRealTime(doneAt, timeZone) ? timeFormat.format(doneAt) : null
              const timeAndPoints = [time, earnedLabel(log.pointsEarned)].filter(Boolean).join(', ')
              return (
                <li
                  key={log.id}
                  ref={(row) => {
                    rows.current[log.id] = row
                  }}
                  tabIndex={-1}
                  className="py-3"
                >
                  <div className="flex items-start gap-3">
                    <PersonMark person={log.user} members={members} className="-mt-0.5 size-7" />
                    <div className="min-w-0 flex-1">
                      <p className="font-marker break-words">
                        <span className="font-bold">{log.user.username}</span>{' '}
                        {whatText(log, showChore)}
                      </p>
                      {timeAndPoints && <p className="text-muted">{timeAndPoints}</p>}
                      {log.comment && (
                        <p className="mt-1 break-words text-muted italic">{log.comment}</p>
                      )}
                    </div>
                    {canUndo && (
                      <button
                        type="button"
                        onClick={() => deleteLog(log, undoneText(log))}
                        aria-disabled={deletingId !== null}
                        aria-label={`Undo ${log.task.name} by ${log.user.username}`}
                        title="Undo"
                        className="button-icon"
                      >
                        <UndoIcon />
                      </button>
                    )}
                    {canRemove && (
                      <button
                        ref={(button) => {
                          removeButtons.current[log.id] = button
                        }}
                        type="button"
                        onClick={() => openConfirm(log)}
                        aria-expanded={confirmId === log.id}
                        aria-label={`Remove ${log.task.name} by ${log.user.username}`}
                        title="Remove"
                        className="button-icon border-danger text-danger"
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                  {confirmId === log.id && (
                    <ConfirmStep
                      confirmLabel="Remove"
                      danger
                      onConfirm={() => deleteLog(log, removedText(log))}
                      onCancel={() => cancelRemove(log)}
                    >
                      {removeQuestion(log, isMine, timeZone)}
                    </ConfirmStep>
                  )}
                  {(canUndo || canRemove) && (
                    <div className="relative">
                      <ErrorMessage
                        text={error?.logId === log.id ? error.text : null}
                        className="mt-2"
                      />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <div className="relative">
        <ErrorMessage text={moreError} className="mt-4" />
      </div>
      {hasMore && (
        <button
          type="button"
          onClick={showMore}
          aria-disabled={loadingMore}
          className="button-outline mt-4 w-full"
        >
          {loadingMore ? 'Loading…' : 'Show more'}
        </button>
      )}
    </>
  )
}
