// An error line. It is always on the page and only its text changes: many
// screen readers miss an alert that comes onto the page with its text
// already in it. A field that failed points at it with its id.
// Empty, it is out of the flow (absolute, no size), so it takes no room
// and adds no gap, but it stays in the accessibility tree: display: none
// would take it out.

export default function ErrorMessage({ id, text, className = '' }) {
  return (
    <p id={id} role="alert" className={`font-bold text-danger empty:absolute ${className}`}>
      {text ?? ''}
    </p>
  )
}
