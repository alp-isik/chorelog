// What a page shows when its data did not load: the reason and "Try again".
// title, when given, says first what did not load.

export default function LoadFailed({ error, onRetry, title }) {
  return (
    <div className="mt-4">
      <p role="alert" className="font-bold text-danger">
        {title && `${title} `}
        {error.message}
      </p>
      <button type="button" onClick={onRetry} className="button-outline mt-3">
        Try again
      </button>
    </div>
  )
}
