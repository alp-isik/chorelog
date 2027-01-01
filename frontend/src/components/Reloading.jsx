// Around numbers of a period: while another one loads (on), the old numbers
// stay in place, pale, with "Loading…" over them, so nothing on the page
// jumps. It waits a moment, so a quick answer does not flash
// (.reloading-sign in animations.css).

export default function Reloading({ on, children }) {
  return (
    <div className="relative" aria-busy={on}>
      <div className={on ? 'reloading-old' : undefined}>{children}</div>
      <p
        role="status"
        className={
          on
            ? 'reloading-sign absolute inset-x-0 top-3 mx-auto w-fit rounded-full border-2 border-ink bg-paper px-4 py-1 font-bold'
            : 'absolute'
        }
      >
        {on ? 'Loading…' : ''}
      </p>
    </div>
  )
}
