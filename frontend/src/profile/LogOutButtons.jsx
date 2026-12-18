// "Log out" for this phone, and "Log out everywhere" for every phone and
// browser the account is logged in on, after a confirm step. The API ends
// every login, this one too, so the app logs out after it.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { useTellIfGone } from '../messages'

export default function LogOutButtons() {
  const { logout } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const everywhereButton = useRef(null)
  const tellIfGone = useTellIfGone()

  async function handleLogOutEverywhere() {
    setError(null)
    try {
      await apiRequest('/auth/logout-everywhere', { method: 'POST' })
      logout()
    } catch (logOutError) {
      setError(logOutError.message)
      tellIfGone('Could not log out everywhere.', logOutError)
    }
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
    <div className="mt-8">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={logout} className="button-outline">
          Log out
        </button>
        {!confirming && (
          <button
            ref={everywhereButton}
            type="button"
            onClick={() => setConfirming(true)}
            className="button-outline"
          >
            Log out everywhere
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
      <ErrorMessage text={error} className="mt-3" />
    </div>
  )
}
