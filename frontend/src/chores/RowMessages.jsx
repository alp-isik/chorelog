// Under the row of a chore (ChoreRow, SmallChoreRow) and in the dinner note: "Not logged" with "Try
// again", and why a log was refused or an undo failed.

import ErrorMessage from '../messages/ErrorMessage'

// ref: of the place of "Not logged". choreName, waitingText, rowLog: from useChoreRow. sheetOpen: an open
// log sheet shows both itself.
export default function RowMessages({ ref, choreName, waitingText, rowLog, sheetOpen }) {
  const { notLogged, sending, busy, error, logNow } = rowLog
  const tryAgainWords = sending ? 'Logging…' : 'Try again'
  return (
    <>
      {/* While "Try again" waits for its answer, the words keep their room, and a screen reader
          reads them again after a new error. */}
      <div ref={ref} className="relative flex flex-wrap items-center gap-x-3">
        <ErrorMessage
          text={sheetOpen ? null : waitingText}
          comesIntoView={false}
          className={`mt-2 min-w-0 break-words ${sending ? 'invisible' : ''}`}
        />
        {waitingText && !sheetOpen && (
          <button
            type="button"
            onClick={() => logNow(notLogged.body)}
            aria-label={`${tryAgainWords} ${choreName}`}
            aria-disabled={busy}
            className="button-outline mt-2 min-h-11"
          >
            {tryAgainWords}
          </button>
        )}
      </div>
      <div className="relative">
        <ErrorMessage text={sheetOpen ? null : error?.text} className="mt-2 break-words" />
      </div>
    </>
  )
}
