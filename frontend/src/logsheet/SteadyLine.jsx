// The line under the title of the log sheet. It has the room of the longest text it can
// show (others), so with large text, where some take two lines, what is under it stays in
// its place.

export default function SteadyLine({ shown, others, bold }) {
  return (
    <div className={`grid min-h-6 ${bold ? 'font-bold' : 'text-muted'}`}>
      <p className="[grid-area:1/1]">{shown}</p>
      {others.map((text) => (
        <span key={text} aria-hidden="true" className="invisible [grid-area:1/1]">
          {text}
        </span>
      ))}
    </div>
  )
}
