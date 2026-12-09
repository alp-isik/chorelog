// The message at the top after a log: "Logged Dishes, +6 pts", with Undo,
// the quickest fix for a wrong tap, and a close button. It never closes by
// itself, so a late tap on Undo can't land on the chore row under it.
// TasksPage holds the message and runs the undo.
//
// The status line is always on the page and only its text changes, so a
// screen reader reads each new message.

import { useRef } from 'react'

function messageText(message) {
  if (!message) {
    return ''
  }
  if (message.error) {
    return message.error
  }
  if (message.undone) {
    return `Undid ${message.completion.task.name}.`
  }
  return `Logged ${message.completion.task.name}, +${message.completion.pointsEarned} pts`
}

export default function LoggedToast({ message, onUndo, onClose }) {
  const closeButton = useRef(null)
  const canUndo = message && !message.undone

  // The Undo button goes away after an undo: move the focus to Close.
  async function handleUndo() {
    if (message.undoing) {
      return
    }
    if (await onUndo()) {
      closeButton.current.focus()
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 mx-auto w-full max-w-md px-5">
      <div
        className={
          message
            ? 'pointer-events-auto flex items-center gap-2 rounded-lg border-2 border-ink bg-paper py-2 pr-2 pl-4 shadow-lg'
            : ''
        }
      >
        <p
          role="status"
          className={`min-w-0 flex-1 font-bold break-words ${message?.error ? 'text-danger' : ''}`}
        >
          {messageText(message)}
        </p>
        {canUndo && (
          <button
            type="button"
            onClick={handleUndo}
            aria-disabled={message.undoing}
            className="button-outline shrink-0"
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
            className="button-outline size-11 shrink-0 px-0 text-xl leading-none"
          >
            ×
          </button>
        )}
      </div>
    </div>
  )
}
