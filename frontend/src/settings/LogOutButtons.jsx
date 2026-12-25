// "Log out" for this phone, and "Log out everywhere" for every phone and
// browser the account is logged in on, after a confirm step. The API ends
// every login, this one too, so the app logs out after it.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon, LogOutIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'

export default function LogOutButtons() {
  const { logout, endSession } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const everywhereButton = useRef(null)

  function handleLogOut() {
    return save(logout, 'Could not log out.')
  }

  function handleLogOutEverywhere() {
    return save(async () => {
      await apiRequest('/auth/logout-everywhere', { method: 'POST' })
      endSession()
    }, 'Could not log out everywhere.')
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancel() {
    flushSync(() => {
      setConfirming(false)
      setError(null)
    })
    everywhereButton.current.focus()
  }

  return (
    <section aria-label="Log out" className={`card mt-4 pt-[4px] ${confirming ? '' : 'pb-[4px]'}`}>
      <div className="divide-y-2 divide-ink/15">
        <button type="button" onClick={handleLogOut} className="button-row">
          Log out
          <LogOutIcon />
        </button>
        {!confirming && (
          <button
            ref={everywhereButton}
            type="button"
            onClick={() => setConfirming(true)}
            className="button-row"
          >
            Log out everywhere
            <ForwardIcon />
          </button>
        )}
      </div>
      {confirming && (
        <ConfirmStep
          confirmLabel="Log out everywhere"
          onConfirm={handleLogOutEverywhere}
          onCancel={cancel}
        >
          Log out on every phone and browser, this one too? You log in again with your password.
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </section>
  )
}
