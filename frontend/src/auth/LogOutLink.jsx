// "Log out" in quiet words, for someone in no household (/start). In a household it is a row of a card
// (LogOutRow).

import { useSave } from '../api/useSave'
import ErrorMessage from '../messages/ErrorMessage'
import { useAuth } from './useAuth'

export default function LogOutLink({ className = '' }) {
  const { logout } = useAuth()
  const { error, saving, save } = useSave()

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => save(logout, 'Could not log out.')}
        aria-disabled={saving}
        className="button-text mx-auto font-normal text-muted"
      >
        Log out
      </button>
      <ErrorMessage text={error?.text} className="text-center" />
    </div>
  )
}
