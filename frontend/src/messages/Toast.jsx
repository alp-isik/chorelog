// The message at the top when something is done: "Logged Dishes, +6 pts",
// "Saved Dishes.". A strip of paper over the header, like the tab bar at the bottom: it hides the
// logo for a moment, never the heading or a button under it. Only text: Undo is in the row of the
// chore. Taps go through it to what is below. The part that draws it holds the text and clears it
// after a few seconds (useStatusText). On a wide window it is a slip of paper over the logo at the
// side, and a problem stands at the bottom there (toast-wide.css). In a sheet that stays open, the
// sheet draws its own: an open sheet covers the page.
//
// problem: a save that failed after the person went on. It stays until a tap
// on its cross: they look at something else now.
//
// Both lines are always on the page and only their text changes, so a screen
// reader reads each new message.

import { CloseIcon } from '../components/icons'
import './toast-wide.css'

export default function Toast({ text, problem = null, onCloseProblem }) {
  let edge = 'absolute'
  if (problem) {
    edge = 'message-bar border-danger'
  } else if (text) {
    edge = 'message-bar border-ink'
  }

  return (
    <div className={`pointer-events-none ${edge}`}>
      <p role="status" className={text ? 'max-w-md text-center text-balance break-words' : ''}>
        {text ?? ''}
      </p>
      <div className={problem ? 'flex w-full max-w-md items-center gap-3 text-danger' : 'absolute'}>
        <p role="alert" className="min-w-0 flex-1 break-words">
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
