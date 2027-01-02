// The button at the bottom of the log sheet: "Log it, +4 pts", "Just log it" or "Just pasta". After a
// tap on a kind of dinner, which is a log already (useKindLog), it is "Done", or "Try again".

import { buttonText } from './sheetWords'

// option: the name that it logs, or null. words: see buttonText. isMain: blue, as there is no better
// next step. isHeld: it can't log now. inert: the pencil is on.
export function SheetLogButton({ chore, option, words, isMain, isHeld, sending, inert, onLog }) {
  return (
    <button
      type="button"
      onClick={onLog}
      aria-disabled={isHeld}
      inert={inert}
      className={`${isMain ? 'button-primary' : 'button-outline w-full'} min-h-12 inert:opacity-40`}
    >
      {sending ? 'Logging…' : buttonText(chore, option, words)}
    </button>
  )
}

// kindLog: what useKindLog returns. onTryAgain sends the same once more.
export function KindLogButton({ kindLog, busy, inert, onDone, onTryAgain }) {
  const { hasFailed, isClosing } = kindLog
  return (
    <button
      type="button"
      onClick={hasFailed ? onTryAgain : onDone}
      aria-disabled={busy}
      inert={inert}
      className="button-primary min-h-12 inert:opacity-40"
    >
      {isClosing ? 'Logging…' : hasFailed ? 'Try again' : 'Done'}
    </button>
  )
}
