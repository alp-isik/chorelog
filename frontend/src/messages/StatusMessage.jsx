// A status line, like "Saved.". It is always on the page, also when it is empty, for the same
// reason as ErrorMessage.

export default function StatusMessage({ id, text, className = '' }) {
  return (
    <p id={id} role="status" className={`font-bold empty:absolute ${className}`}>
      {text ?? ''}
    </p>
  )
}
