// One log: who, what, when, the points, and the note. Only the page of a chore says how its points
// were made. In edit mode, your own log has a pencil for its day (DayForm), and each log that this
// person may remove has a box at its left: a tap on the row ticks it, and RemovePicked removes the
// ticked ones.

import { useId, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { earnedLabel, pointsSum, pointsText } from '../chores/chorePoints'
import ConfirmStep from '../components/ConfirmStep'
import { PencilIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import PersonMark from '../people/PersonMark'
import { showsPoints } from '../points/pointsShown'
import { ALL_NAMES, placeOfLog } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { chorePageFromLog } from '../stats/chorePage'
import { dayInText, dayKey, hasRealTime, makeTimeFormat } from '../time/time'
import { canRemove } from './canRemove'
import DayForm from './DayForm'
import '../components/pick-rows.css'

// What was done, and where: "Dishes", "Make dinner: Tacos ×3", "Vacuum: Upstairs". On a chore's
// own page its name says nothing new: "Tacos ×3". mostRooms: see placeOfLog.
function whatText(log, showChore, home, mostRooms) {
  // Its own page has the place at the top.
  const task = showChore ? log.task : { ...log.task, sharesName: false }
  const place = placeOfLog(log, task, home, mostRooms)
  const details = [log.option?.label, place].filter(Boolean).join(', ')
  const names = [showChore && log.task.name, details].filter(Boolean)
  const amount = log.quantity > 1 ? ` ×${log.quantity}` : ''
  return `${names.join(': ')}${amount}`
}

// 'Remove your "Make dinner: Tacos" from yesterday, 18:05? You lose 4 pts.'
function removeQuestion(log, when, home, showPoints) {
  const question = `Remove your "${whatText(log, true, home)}" from ${when}?`
  if (!showPoints || log.pointsEarned === 0) {
    return question
  }
  return `${question} You lose ${pointsText(log.pointsEarned)}.`
}

// ref: the row, which can take the focus. showChore: the name of the chore too, and a tap opens its
// page, but not on a row with a box: there it ticks the box.
// keepsRoom: some logs of the list can change, so each row has the room for a pencil, also before edit
// mode. In edit mode, each row also has the room for a box at its left, so the marks stay in one line.
// open: 'day' for the form with the day, 'remove' for the question before a remove, or null. busy: a
// log is being moved or removed. canLogAgain: see DayForm. isPicked: its box is ticked.
export default function LogRow({
  ref,
  log,
  user,
  members,
  showChore,
  keepsRoom,
  editing,
  open,
  busy,
  canLogAgain,
  isPicked,
  onPick,
  error,
  onOpen,
  onCancel,
  onMove,
  onDelete,
}) {
  const { pathname, search } = useLocation()
  const { timeZone } = user.group
  const home = useHome()
  const editButton = useRef(null)
  const showPoints = showsPoints(user)
  const isMine = log.user.id === user.id
  const canPick = editing && canRemove(log, user)
  const boxId = useId()
  const doneAt = new Date(log.completedAt)
  const time = hasRealTime(doneAt, timeZone)
    ? makeTimeFormat(undefined, timeZone).format(doneAt)
    : null
  const day = dayInText(dayKey(doneAt, timeZone), timeZone)
  const when = [day, time].filter(Boolean).join(', ')
  const nameOfLog = `${whatText(log, true, home)} by ${log.user.username}, ${when}`
  const points = showChore ? earnedLabel(log.pointsEarned) : pointsSum(log)
  const timeAndPoints = [time, showPoints && points].filter(Boolean).join(', ')

  const words = (
    <>
      <span className="block font-marker break-words">
        <span className="font-bold">{log.user.username}</span>{' '}
        {whatText(log, showChore, home, showChore ? undefined : ALL_NAMES)}
      </span>{' '}
      {timeAndPoints && <span className="block text-muted">{timeAndPoints}</span>}
    </>
  )

  // Back to the button that opened the form or the question.
  function cancel() {
    onCancel()
    editButton.current.focus()
  }

  return (
    <li ref={ref} tabIndex={-1} className={isPicked ? 'pick-row row-picked' : 'pick-row'}>
      <div className="relative flex flex-wrap items-start gap-x-3">
        {editing && keepsRoom && (
          <span className="pick-box">
            {canPick && (
              <input
                id={boxId}
                type="checkbox"
                checked={isPicked}
                onChange={onPick}
                aria-label={`Pick ${nameOfLog}`}
              />
            )}
          </span>
        )}
        <PersonMark person={log.user} members={members} className="-mt-0.5 size-7" />
        {/* With large text, the words go under the mark: they have no room beside it. */}
        <div className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
          {canPick && (
            <label htmlFor={boxId} className="pick-tap block">
              {words}
            </label>
          )}
          {!canPick && showChore && (
            <Link
              {...chorePageFromLog(log.task, pathname + search)}
              className="-mx-2 block rounded-lg px-2 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-marker active:bg-ink/10"
            >
              {words}
            </Link>
          )}
          {!canPick && !showChore && words}
          {log.comment && <p className="mt-1 break-words text-muted italic">{log.comment}</p>}
        </div>
        {/* In edit mode the log of somebody else has no pencil, and its words take that room: it makes up
            for the box. */}
        {keepsRoom && !(canPick && !isMine) && (
          <div className="relative ml-auto size-11 shrink-0">
            {canPick && isMine && (
              <button
                ref={editButton}
                type="button"
                onClick={() => onOpen('day')}
                aria-disabled={busy}
                aria-expanded={open !== null}
                aria-label={`Change ${nameOfLog}`}
                title="Change"
                className="button-icon"
              >
                <PencilIcon />
              </button>
            )}
          </div>
        )}
      </div>
      {open === 'day' && (
        <DayForm
          log={log}
          timeZone={timeZone}
          saving={busy}
          canLogAgain={canLogAgain}
          onSave={onMove}
          onRemove={() => onOpen('remove')}
          onCancel={cancel}
        />
      )}
      {open === 'remove' && (
        <ConfirmStep confirmLabel="Remove" danger onConfirm={onDelete} onCancel={cancel}>
          {removeQuestion(log, when, home, showPoints)}
        </ConfirmStep>
      )}
      {canPick && (
        <div className="relative">
          <ErrorMessage text={error} className="mt-2" />
        </div>
      )}
    </li>
  )
}
