// What a page shows when its data did not load: the reason and "Try again".

export default function LoadFailed({ error, onRetry }) {
  return (
    <div className="mt-4">
      <p role="alert" className="font-bold text-danger">
        {error.message}
      </p>
      <button type="button" onClick={onRetry} className="button-outline mt-3">
        Try again
      </button>
    </div>
  )
}
