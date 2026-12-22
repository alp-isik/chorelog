// The round check in the row of a chore: a tap logs it. It is open while there is something
// to do. It fills at the tap, pops a little and shows the points when the log is in, and
// stays filled as long as Undo is there. Then it is open again, because a chore can be done
// twice a day. ChoreRow sends the log.

import { CheckIcon } from '../components/icons'

// describedBy: the id of the line with the points and who did it last. opensSheet: a tap
// opens the log sheet. log: the log that Undo can still take back, or null.
export default function LogButton({
  ref,
  choreName,
  describedBy,
  opensSheet,
  sending,
  disabled,
  log,
  onTap,
}) {
  const isFilled = sending || log !== null

  return (
    <div className="relative shrink-0">
      <button
        ref={ref}
        type="button"
        onClick={onTap}
        aria-disabled={disabled}
        aria-label={`Log ${choreName}`}
        aria-describedby={describedBy}
        aria-haspopup={opensSheet ? 'dialog' : undefined}
        title="Log"
        className={`button-icon button-check ${isFilled ? 'button-check-done' : ''} ${log ? 'log-pop' : ''}`}
      >
        <CheckIcon />
      </button>
      {/* A screen reader hears it from the message at the top. */}
      {log?.pointsEarned > 0 && (
        <span
          key={log.id}
          aria-hidden="true"
          className="log-points pointer-events-none absolute inset-x-0 bottom-full z-1 mx-auto mb-1 w-fit rounded-full bg-marker px-2 text-sm font-bold text-on-marker"
        >
          +{log.pointsEarned}
        </span>
      )}
    </div>
  )
}
