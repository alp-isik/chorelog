// A status line, like "Saved.". It is always on the page and only its text
// changes: many screen readers miss a status that comes onto the page with
// its text already in it.

export default function StatusMessage({ text, className = '' }) {
  return (
    <p role="status" className={`font-bold empty:hidden ${className}`}>
      {text ?? ''}
    </p>
  )
}
