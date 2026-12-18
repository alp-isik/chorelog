// The message at the top when something is done: "Logged Dishes, +6 pts",
// "Saved Dishes.". Only text: Undo is in the row of the chore. Taps go
// through it to what is below. The part that draws it holds the text and
// clears it after a few seconds (useStatusText). In a sheet that stays open,
// the sheet draws its own: an open sheet covers the page.
//
// The status line is always on the page and only its text changes, so a
// screen reader reads each new message.

export default function Toast({ text }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 mx-auto flex w-full max-w-md justify-center px-5">
      <p
        role="status"
        className={
          text
            ? 'min-w-0 rounded-[1.75rem] border-2 border-ink bg-paper px-6 py-3 text-center leading-5 font-bold break-words shadow-lg'
            : ''
        }
      >
        {text ?? ''}
      </p>
    </div>
  )
}
