// The card "Account" in the settings. "Log out" for this phone (LogOutRow), and "Log out everywhere" for every phone and browser, after
// a confirm step. The API ends every login then, this one too, so the app logs out after it. A trial
// is on one phone only, and has just the first.

import { useId } from 'react'
import { Link } from 'react-router'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import LogOutRow from '../auth/LogOutRow'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import CardHeading from '../components/CardHeading'

export default function LogOutButtons() {
  const { user, endSession } = useAuth()
  const { error, setError, save } = useSave()
  const titleId = useId()
  // The confirm step of "Log out everywhere".
  const { isOpen, open, close, openButton } = useOpenPart(() => setError(null))

  function handleLogOutEverywhere() {
    return save(async () => {
      await apiRequest('/auth/logout-everywhere', { method: 'POST' })
      endSession()
    }, 'Could not log out everywhere.')
  }

  return (
    <section aria-labelledby={titleId} className="page-card">
      <CardHeading id={titleId}>Account</CardHeading>
      <div className="divide-y-2 divide-ink/15">
        <LogOutRow />
        {!user.household.trialEndsAt && !isOpen && (
          <button ref={openButton} type="button" onClick={open} className="button-row">
            Log out everywhere
            <ForwardIcon />
          </button>
        )}
        {isOpen && (
          <div className="pb-3">
            <ConfirmStep
              confirmLabel="Log out everywhere"
              onConfirm={handleLogOutEverywhere}
              onCancel={close}
            >
              Log out on every phone and browser, this one too? You log in again with your password.
            </ConfirmStep>
            <ErrorMessage text={error?.text} className="mt-3" />
          </div>
        )}
        <Link to="/privacy" state={{ back: '/people/settings' }} className="button-row">
          What ChoreLog stores about you
          <ForwardIcon />
        </Link>
      </div>
    </section>
  )
}
