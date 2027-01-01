// The logs of a chore of today, for the log sheet. Each one of yours: "You logged it at 18:16", with
// Undo, also on the page of the chore. And the ones of the others: "Linn logged Tacos at 18:16".

import { useId } from 'react'
import { TickIcon, UndoIcon } from '../components/icons'
import { placeOfLog } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { dayKey, forDay, makeTimeFormat } from '../time/time'

// The rest is a number: with a busy chore the names must stay in view.
const SHOWN_OTHERS = 2

// "You logged Pasta 2× at 18:16", "You logged it at 18:16: Upstairs", or "You logged Pasta for yesterday". log: with its option,
// quantity, rooms and completedAt. task: its chore. mostRooms: see placeOfLog.
function loggedAtText(name, log, { task, timeZone, home, mostRooms }) {
  const { option, quantity, completedAt } = log
  const amount = quantity > 1 ? ` ${quantity}×` : ''
  const doneAt = new Date(completedAt)
  const lateDay = forDay(dayKey(doneAt, timeZone), timeZone)
  // "6:16 PM" stays on one line.
  const time = makeTimeFormat(undefined, timeZone).format(doneAt).replace(' ', '\u00a0')
  const when = lateDay || ` at ${time}`
  const place = placeOfLog(log, task, home, mostRooms)
  return `${name} logged ${option?.label ?? 'it'}${amount}${when}${place && `: ${place}`}`
}

// logs: newest first, each with the username of who did it.
export function OthersToday({ logs, task, timeZone }) {
  const home = useHome()
  if (logs.length === 0) {
    return null
  }
  const more = logs.length - SHOWN_OTHERS
  return (
    <ul className="mb-1">
      {logs.slice(0, SHOWN_OTHERS).map((log) => (
        <li key={log.id} className="flex items-center gap-1.5">
          <Tick />
          <span className="min-w-0 break-words">
            {loggedAtText(log.username, log, { task, timeZone, home })}
          </span>
        </li>
      ))}
      {more > 0 && <li className="text-muted">And {more} more today.</li>}
    </ul>
  )
}

function Tick() {
  return (
    <span className="shrink-0 text-tick">
      <TickIcon />
    </span>
  )
}

// savingName: what is on its way, before there is a log. The line has its place from the start.
// textRoom: a class with the room over and under the text, which takes two lines on a small screen.
export default function LoggedToday({
  log,
  savingName,
  task,
  timeZone,
  mostRooms,
  textRoom = '',
  busy,
  undoing,
  onUndo,
}) {
  const home = useHome()
  const textId = useId()
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <p className={`flex min-w-0 flex-1 basis-40 items-center gap-1.5 ${textRoom}`}>
        {log && <Tick />}
        <span id={textId} className="min-w-0 break-words">
          {log
            ? loggedAtText('You', log, { task, timeZone, home, mostRooms })
            : `Logging ${savingName}…`}
        </span>
      </p>
      <button
        type="button"
        onClick={onUndo}
        aria-disabled={busy}
        aria-label={`Undo ${task.name}`}
        aria-describedby={textId}
        className="button-text"
      >
        <UndoIcon />
        {undoing ? 'Undoing…' : 'Undo'}
      </button>
    </div>
  )
}
