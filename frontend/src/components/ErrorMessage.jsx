// An error line. It is always on the page and only its text changes: many
// screen readers miss an alert that comes onto the page with its text
// already in it. A field that failed points at it with its id.

export default function ErrorMessage({ id, text, className = '' }) {
  return (
    <p id={id} role="alert" className={`font-bold text-danger empty:hidden ${className}`}>
      {text ?? ''}
    </p>
  )
}
