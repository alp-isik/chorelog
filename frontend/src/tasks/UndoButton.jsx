// The Undo button in the row of a chore that was just logged. Its ring
// empties in 8 seconds (the countdown-ring animation in index.css), and the
// end of the ring ends the Undo. A mouse on the button or the keyboard focus
// on it pauses the ring. ChoreRow holds the log and runs the undo.

import { UndoIcon } from '../components/icons'

// The ring lies on the middle of the 2px border of the 44px button.
const RING_RADIUS = 21
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

// A new countdownKey starts the ring again.
export default function UndoButton({
  choreName,
  countdownKey,
  undoing,
  disabled,
  onUndo,
  onTimeUp,
}) {
  return (
    <button
      type="button"
      onClick={onUndo}
      aria-disabled={disabled}
      aria-label={`Undo ${choreName}`}
      title="Undo"
      className="countdown button-outline relative grid size-11 shrink-0 place-items-center rounded-full p-0"
    >
      <UndoIcon />
      <svg
        key={countdownKey}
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
            animationPlayState: undoing ? 'paused' : undefined,
          }}
          onAnimationEnd={onTimeUp}
        />
      </svg>
    </button>
  )
}
