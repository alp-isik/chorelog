// The message at the top when something is done: "Logged Dishes, +6 pts",
// "Saved Dishes.". Only text: Undo is in the row of the chore. Taps go
// through it to what is below. The part that draws it holds the text and
// clears it after a few seconds (useStatusText). In a sheet that stays open,
// the sheet draws its own: an open sheet covers the page.
//
// problem: a save that failed after the person went on. It stays until a tap
// on its cross: they look at something else now.
//
// Both lines are always on the page and only their text changes, so a screen
// reader reads each new message.

import { CloseIcon } from '../components/icons'

const NOTE = 'max-w-full min-w-0 rounded-[1.75rem] border-2 bg-paper leading-5 font-bold shadow-lg'

export default function Toast({ text, problem = null, onCloseProblem }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 mx-auto flex w-full max-w-md flex-col items-center gap-2 px-5">
      <p
        role="status"
        className={text ? `${NOTE} border-ink px-6 py-3 text-center break-words` : ''}
      >
        {text ?? ''}
      </p>
      <div
        className={
          problem
            ? `${NOTE} flex items-center gap-3 border-danger py-2 pr-2 pl-6 text-danger`
            : 'absolute'
        }
      >
        <p role="alert" className="min-w-0 break-words">
          {problem ?? ''}
        </p>
        {problem && (
          <button
            type="button"
            onClick={onCloseProblem}
            aria-label="Close the message"
            title="Close"
            className="button-icon pointer-events-auto text-ink"
          >
            <CloseIcon />
          </button>
        )}
      </div>
    </div>
  )
}
