// Under the row of a chore (ChoreRow, SmallChoreRow): "Not logged" with "Try again", and why a log was
// refused or an undo failed. An open log sheet shows both itself. row: from useChoreRow.

import ErrorMessage from '../messages/ErrorMessage'

export default function RowMessages({ row }) {
  const { sheetOpen, sending, busy, notLogged, waitingText, error, errorBox, choreName } = row
  const tryAgainWords = sending ? 'Logging…' : 'Try again'
  return (
    <>
      {/* While "Try again" waits for its answer, the words keep their room, and a screen reader
          reads them again after a new error. */}
      <div ref={errorBox} className="relative flex flex-wrap items-center gap-x-3">
        <ErrorMessage
          text={sheetOpen ? null : waitingText}
          comesIntoView={false}
          className={`mt-2 min-w-0 break-words ${sending ? 'invisible' : ''}`}
        />
        {waitingText && !sheetOpen && (
          <button
            type="button"
            onClick={() => row.logNow(notLogged.body)}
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
