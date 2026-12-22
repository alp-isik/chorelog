// One log: who, what, when, the points and the note. In edit mode, a log that
// this person may take back has a trash can, which asks first: to fix a wrong
// log, remove it and log it again.

import { useRef } from 'react'
import { earnedLabel, pointsText } from '../chores/chorePoints'
import ConfirmStep from '../components/ConfirmStep'
import { TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import PersonMark from '../people/PersonMark'
import { dayKey, hasRealTime, makeTimeFormat } from '../time/time'
import { canRemove } from './canRemove'
import { dayInText } from './logMessages'

// What was done: "Dishes", "Make dinner: Tacos ×3". On a chore's own page
// its name says nothing new: "Tacos ×3".
function whatText(log, showChore) {
  const names = [showChore && log.task.name, log.option?.label].filter(Boolean)
  const amount = log.quantity > 1 ? ` ×${log.quantity}` : ''
  return `${names.join(': ')}${amount}`
}

// 'Remove Mia's "Make dinner: Tacos" from yesterday, 18:05? They lose 4 pts.'
function removeQuestion(log, isMine, when) {
  const whose = isMine ? 'your' : `${log.user.username}'s`
  const question = `Remove ${whose} "${whatText(log, true)}" from ${when}?`
  if (log.pointsEarned === 0) {
    return question
  }
  return `${question} ${isMine ? 'You' : 'They'} lose ${pointsText(log.pointsEarned)}.`
}

// ref: the row, which can take the focus. showChore: the name of the chore too.
// keepsRoom: some rows have a trash can in edit mode, so each row has the room for
// it, also before: nothing moves when edit mode starts. asking: the question before
// a remove is open. busy: a log is being removed.
export default function LogRow({
  ref,
  log,
  user,
  members,
  showChore,
  keepsRoom,
  editing,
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
  const hasButton = editing && canRemove(log, user)
  const doneAt = new Date(log.completedAt)
  const time = hasRealTime(doneAt, timeZone)
    ? makeTimeFormat(undefined, timeZone).format(doneAt)
    : null
  const day = dayInText(dayKey(doneAt, timeZone), timeZone)
  const when = [day, time].filter(Boolean).join(', ')
  const timeAndPoints = [time, earnedLabel(log.pointsEarned)].filter(Boolean).join(', ')

  // Back to the button that opened the question.
  function cancel() {
    onCancel()
    removeButton.current.focus()
  }

  return (
    <li ref={ref} tabIndex={-1} className="py-3">
      <div className="flex flex-wrap items-start gap-x-3">
        <PersonMark person={log.user} members={members} className="-mt-0.5 size-7" />
        {/* With large text, the words go under the mark: they have no room beside it. */}
        <div className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
          <p className="font-marker break-words">
            <span className="font-bold">{log.user.username}</span> {whatText(log, showChore)}
          </p>
          {timeAndPoints && <p className="text-muted">{timeAndPoints}</p>}
          {log.comment && <p className="mt-1 break-words text-muted italic">{log.comment}</p>}
        </div>
        {keepsRoom && (
          <div className="ml-auto size-11 shrink-0">
            {hasButton && (
              <button
                ref={removeButton}
                type="button"
                onClick={onAsk}
                aria-disabled={busy}
                aria-expanded={asking}
                aria-label={`Remove ${whatText(log, true)} by ${log.user.username}, ${when}`}
                title="Remove"
                className="button-icon border-danger text-danger"
              >
                <TrashIcon />
              </button>
            )}
          </div>
        )}
      </div>
      {asking && (
        <ConfirmStep confirmLabel="Remove" danger onConfirm={onDelete} onCancel={cancel}>
          {removeQuestion(log, isMine, when)}
        </ConfirmStep>
      )}
      {hasButton && (
        <div className="relative">
          <ErrorMessage text={error} className="mt-2" />
        </div>
      )}
    </li>
  )
}
