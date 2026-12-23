// Logs, newest first, with a heading for each day (in the household's time
// zone) and "Show more" for older ones. In edit mode, a log can be removed
// (LogRow).

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { isAdmin } from '../auth/roles'
import { FoldIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages, useTellIfGone } from '../messages/messages'
import { dayHeading, dayKey } from '../time/time'
import { canRemove } from './canRemove'
import { removedText } from './logMessages'
import LogRow from './LogRow'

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

// pages: what useLogPages returns, loaded. members: the people in the
// household, for their colors. heading: the ref of the heading over the
// list. DayHeading: 'h2' or 'h3', one level under that heading. empty: what
// shows when there are no logs. canEdit: this person may remove some of them.
// editing: edit mode is on, and those show their trash can. onRemoved runs after
// a remove.
export default function LogBook({
  pages,
  user,
  members,
  heading,
  DayHeading,
  showChore = false,
  empty,
  canEdit,
  editing,
  onRemoved,
}) {
  const { logs, hasMore } = pages
  const { timeZone } = user.group
  const [error, setError] = useActionError()
  const [moreError, setMoreError] = useActionError()
  const [loadingMore, setLoadingMore] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()
  const rows = useRef({})

  // The crossed-out pencil takes an open question along.
  if (!editing && confirmId !== null) {
    setConfirmId(null)
    setError(null)
  }

  // The focus goes to a log when the button that had it is gone, so the
  // keyboard goes on from that place in the list.
  function focusLog(log) {
    const row = rows.current[log?.id] ?? heading.current
    row?.focus({ preventScroll: true })
  }

  async function deleteLog(log) {
    if (deletingId !== null) {
      return
    }
    setError(null)
    setDeletingId(log.id)
    try {
      await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
      takeOut(log, removedText(log))
    } catch (deleteError) {
      // Someone else removed it already: it goes here too.
      if (deleteError.status === 404) {
        takeOut(log, deleteError.message)
      } else {
        setError({ logId: log.id, ...actionError(deleteError) })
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

  function cancelRemove() {
    setError(null)
    setConfirmId(null)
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

  // A member in edit mode, between logs without a trash can.
  function ownLogsHint() {
    if (!editing || isAdmin(user) || logs.every((log) => log.user.id === user.id)) {
      return null
    }
    if (logs.some((log) => canRemove(log, user))) {
      // In the room over the first day, so no log moves when edit mode starts.
      return <p className="-mb-6 pt-1 text-sm/5 text-muted">You can remove only your own logs.</p>
    }
    return (
      <p className="mt-4 text-muted">
        You can remove only your own logs. "Show more" has the older ones.
      </p>
    )
  }

  return (
    <>
      {logs.length === 0 && !hasMore && empty}
      {ownLogsHint()}
      {groupByDay(logs, timeZone).map((group) => (
        <section key={group.day} className="mt-6">
          <DayHeading className="font-marker text-xl font-bold">
            {dayHeading(group.day, timeZone)}
          </DayHeading>
          <ul className="@container divide-y-2 divide-ink/15">
            {group.logs.map((log) => (
              <LogRow
                key={log.id}
                ref={(row) => {
                  rows.current[log.id] = row
                }}
                log={log}
                user={user}
                members={members}
                showChore={showChore}
                keepsRoom={canEdit}
                editing={editing}
                asking={confirmId === log.id}
                busy={deletingId !== null}
                error={error?.logId === log.id ? error.text : null}
                onAsk={() => openConfirm(log)}
                onCancel={cancelRemove}
                onDelete={() => deleteLog(log)}
              />
            ))}
          </ul>
        </section>
      ))}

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
    </>
  )
}
