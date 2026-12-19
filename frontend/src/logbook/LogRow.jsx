// One log: who, what, when, the points and the note. For 30 days after a log
// was typed in, its maker and an admin can take it back: to fix a wrong log,
// remove it and log it again. Your own log of the last 24 hours has Undo, one
// tap. The others have Remove, which asks first: an old log is rarely a
// misclick. The API checks the same rules, but knows no confirm.

import { useRef } from 'react'
import { isAdmin } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { TrashIcon, UndoIcon } from '../components/icons'
import PersonMark from '../people/PersonMark'
import { dayInText, removedText, undoneText } from '../tasks/logMessages'
import { earnedLabel } from '../tasks/points'
import { dayKey, hasRealTime, makeTimeFormat } from '../tasks/time'

const DAY_MS = 24 * 60 * 60 * 1000
const UNDO_WINDOW_MS = DAY_MS
// The same as REMOVE_DAYS in the API (backend/services/completion.js).
const REMOVE_WINDOW_MS = 30 * DAY_MS

function isYoungerThan(log, windowMs) {
  return Date.now() - new Date(log.createdAt).getTime() < windowMs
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

// ref: the row, which can take the focus. showChore: the name of the chore too.
// asking: the question before a remove is open. busy: a log is being removed.
// onDelete gets what to say after it.
export default function LogRow({
  ref,
  log,
  user,
  members,
  showChore,
  asking,
  busy,
  error,
  onAsk,
  onCancel,
  onDelete,
}) {
  const { timeZone } = user.group
  const removeButton = useRef(null)
  const isMine = log.user.id === user.id
  const canUndo = isMine && isYoungerThan(log, UNDO_WINDOW_MS)
  const canRemove = !canUndo && (isMine || isAdmin(user)) && isYoungerThan(log, REMOVE_WINDOW_MS)
  const doneAt = new Date(log.completedAt)
  const time = hasRealTime(doneAt, timeZone)
    ? makeTimeFormat(undefined, timeZone).format(doneAt)
    : null
  const timeAndPoints = [time, earnedLabel(log.pointsEarned)].filter(Boolean).join(', ')

  // Back to the button that opened the question.
  function cancel() {
    onCancel()
    removeButton.current.focus()
  }

  return (
    <li ref={ref} tabIndex={-1} className="py-3">
      <div className="flex items-start gap-3">
        <PersonMark person={log.user} members={members} className="-mt-0.5 size-7" />
        <div className="min-w-0 flex-1">
          <p className="font-marker break-words">
            <span className="font-bold">{log.user.username}</span> {whatText(log, showChore)}
          </p>
          {timeAndPoints && <p className="text-muted">{timeAndPoints}</p>}
          {log.comment && <p className="mt-1 break-words text-muted italic">{log.comment}</p>}
        </div>
        {canUndo && (
          <button
            type="button"
            onClick={() => onDelete(undoneText(log))}
            aria-disabled={busy}
            aria-label={`Undo ${log.task.name} by ${log.user.username}`}
            title="Undo"
            className="button-icon"
          >
            <UndoIcon />
          </button>
        )}
        {canRemove && (
          <button
            ref={removeButton}
            type="button"
            onClick={onAsk}
            aria-expanded={asking}
            aria-label={`Remove ${log.task.name} by ${log.user.username}`}
            title="Remove"
            className="button-icon border-danger text-danger"
          >
            <TrashIcon />
          </button>
        )}
      </div>
      {asking && (
        <ConfirmStep
          confirmLabel="Remove"
          danger
          onConfirm={() => onDelete(removedText(log))}
          onCancel={cancel}
        >
          {removeQuestion(log, isMine, timeZone)}
        </ConfirmStep>
      )}
      {(canUndo || canRemove) && (
        <div className="relative">
          <ErrorMessage text={error} className="mt-2" />
        </div>
      )}
    </li>
  )
}
