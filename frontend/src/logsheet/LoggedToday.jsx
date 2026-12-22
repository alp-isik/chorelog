// The way back from a wrong log, in the log sheet: "You logged it at 18:16", with Undo. Your
// last log of the chore, only today, like the row of the chore, whose Undo is gone after a
// few seconds. An older log is removed on Stats.

import { TickIcon, UndoIcon } from '../components/icons'
import { makeTimeFormat } from '../time/time'

// "You logged Pasta 2× at 18:16". log: myLogToday of the chore, from GET /tasks.
function loggedAtText({ option, quantity, completedAt }, timeZone) {
  const amount = quantity > 1 ? ` ${quantity}×` : ''
  const time = makeTimeFormat(undefined, timeZone).format(new Date(completedAt))
  return `You logged ${option?.label ?? 'it'}${amount} at ${time}`
}

export default function LoggedToday({ log, choreName, timeZone, busy, undoing, onUndo }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <p className="flex min-w-0 flex-1 basis-40 items-center gap-1.5">
        <span className="shrink-0 text-tick">
          <TickIcon />
        </span>
        <span className="min-w-0 break-words">{loggedAtText(log, timeZone)}</span>
      </p>
      <button
        type="button"
        onClick={onUndo}
        aria-disabled={busy}
        aria-label={`Undo ${choreName}`}
        className="button-text"
      >
        <UndoIcon />
        {undoing ? 'Undoing…' : 'Undo'}
      </button>
    </div>
  )
}
