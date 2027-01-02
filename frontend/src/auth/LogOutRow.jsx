// The row "Log out", for this phone: at the end of a card, on People and in the settings. Nobody
// can log in to a trial again, so there it asks first, in the same place.

import { useSave } from '../api/useSave'
import ConfirmStep from '../components/ConfirmStep'
import { LogOutIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import { useAuth } from './useAuth'

// The card has 4 px under the row. What stands in its place needs the usual 16.
export default function LogOutRow() {
  const { user, logout } = useAuth()
  const { error, setError, save } = useSave()
  // The question of a trial.
  const { isOpen, open, close, openButton } = useOpenPart(() => setError(null))

  // After it, the guards open the first page (RequireLogin).
  function handleLogOut() {
    return save(logout, 'Could not log out.')
  }

  return (
    <div className={isOpen || error ? 'pb-[12px]' : undefined}>
      {!isOpen && (
        <button
          ref={openButton}
          type="button"
          onClick={user.household.trialEndsAt ? open : handleLogOut}
          className="button-row"
        >
          Log out
          <LogOutIcon />
        </button>
      )}
      {isOpen && (
        <ConfirmStep danger confirmLabel="Log out" onConfirm={handleLogOut} onCancel={close}>
          Log out? That ends the trial, and you can&apos;t come back to this household. With an
          account, you keep its chores and your own logs.
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className={isOpen ? 'mt-2' : undefined} />
    </div>
  )
}
