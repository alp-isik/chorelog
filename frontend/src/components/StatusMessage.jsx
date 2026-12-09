// A status line, like "Saved.". It is always on the page and only its text
// changes: many screen readers miss a status that comes onto the page with
// its text already in it. Empty, it is out of the flow (absolute, no
// size), so it takes no room and adds no gap, but it stays in the
// accessibility tree: display: none would take it out.

export default function StatusMessage({ text, className = '' }) {
  return (
    <p role="status" className={`font-bold empty:absolute ${className}`}>
      {text ?? ''}
    </p>
  )
}
