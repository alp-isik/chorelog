// "Try it without an account", on the login and register pages: opens a household with invented
// people, a new one for each visitor.

import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import ErrorMessage from '../messages/ErrorMessage'

export default function TryIt() {
  const { startTrial } = useAuth()
  const { error, saving, save } = useSave()

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => save(startTrial, 'Could not start a trial.')}
        aria-disabled={saving}
        className="button-outline w-full py-3"
      >
        {saving ? 'Opening a household…' : 'Try it without an account'}
      </button>
      <p className="mt-1 text-center text-balance text-muted">
        A household with invented people, for one day.
      </p>
      <ErrorMessage text={error?.text} className="mt-2" />
    </div>
  )
}
