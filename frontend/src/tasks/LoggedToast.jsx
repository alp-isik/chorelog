// The message at the top after a log: "Logged Dishes, +6 pts", with Undo,
// the quickest fix for a wrong tap, and a close button. It closes itself
// after 8 seconds (the countdown-ring animation in index.css). The ring on
// the close button empties to show the time left. A tap on the message
// keeps it open. A mouse on it or the keyboard focus in it pauses the ring.
// An error stays until it is closed. TasksPage holds the message and runs
// the undo.
//
// The status line is always on the page and only its text changes, so a
// screen reader reads each new message.

import { useRef, useState } from 'react'

// The ring lies on the middle of the 2px border of the 44px close button.
const RING_RADIUS = 21
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

// "Gym: Push" for a log with an option, else the chore's name.
function loggedName(completion) {
  if (completion.option) {
    return `${completion.task.name}: ${completion.option.label}`
  }
  return completion.task.name
}

function messageText(message) {
  if (!message) {
    return ''
  }
  if (message.error) {
    return message.error
  }
  const name = loggedName(message.completion)
  if (message.undone) {
    return `Undid ${name}.`
  }
  // A chore worth no points is only counted.
  if (message.completion.pointsEarned === 0) {
    return `Logged ${name}.`
  }
  return `Logged ${name}, +${message.completion.pointsEarned}\u00a0pts`
}

// A new log, or the same log undone, starts a new countdown.
function countdownKey(message) {
  return `${message.completion.id}-${message.undone}`
}

export default function LoggedToast({ message, onUndo, onClose, onTimeUp }) {
  const box = useRef(null)
  const closeButton = useRef(null)
  const [keptKey, setKeptKey] = useState(null)
  const canUndo = message && !message.undone
  const key = message ? countdownKey(message) : null
  const countsDown = message && !message.error && keptKey !== key

  // The Undo button goes away after an undo: move the focus to Close.
  async function handleUndo() {
    if (message.undoing) {
      return
    }
    if (await onUndo()) {
      closeButton.current.focus()
    }
  }

  // A tap on the text or the space around it keeps the message open.
  function keepOpen(event) {
    if (event.target.closest('button')) {
      return
    }
    setKeptKey(key)
  }

  // onClose moves the focus on, so use it only when the focus is in here.
  function handleTimeUp() {
    if (box.current.contains(document.activeElement)) {
      onClose()
      return
    }
    onTimeUp()
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 mx-auto w-full max-w-md px-5">
      <div
        ref={box}
        onClick={keepOpen}
        className={
          message
            ? 'countdown pointer-events-auto flex items-center gap-2 rounded-[2rem] border-2 border-ink bg-paper py-2 pr-2 pl-6 shadow-lg'
            : ''
        }
      >
        <p
          role="status"
          className={`min-w-0 flex-1 leading-5 font-bold break-words ${message?.error ? 'text-danger' : ''}`}
        >
          {messageText(message)}
        </p>
        {canUndo && (
          <button
            type="button"
            onClick={handleUndo}
            aria-disabled={message.undoing}
            className="button-outline h-11 shrink-0 rounded-full px-4"
          >
            {message.undoing ? 'Undoing…' : 'Undo'}
          </button>
        )}
        {message && (
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Close the message"
            className="button-outline relative size-11 shrink-0 rounded-full px-0 text-xl leading-none"
          >
            ×
            {countsDown && (
              <svg
                key={key}
                aria-hidden="true"
                viewBox="0 0 44 44"
                className="pointer-events-none absolute -inset-0.5 size-11 -rotate-90"
              >
                <circle
                  cx="22"
                  cy="22"
                  r={RING_RADIUS}
                  fill="none"
                  strokeWidth="2"
                  className="countdown-ring stroke-marker"
                  style={{
                    '--ring-length': RING_LENGTH,
                    strokeDasharray: RING_LENGTH,
                    animationPlayState: message.undoing ? 'paused' : undefined,
                  }}
                  onAnimationEnd={handleTimeUp}
                />
              </svg>
            )}
          </button>
        )}
      </div>
    </div>
  )
}
