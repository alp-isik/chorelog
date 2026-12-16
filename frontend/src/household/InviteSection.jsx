// Admins only: the invite code, its join link as a QR code, and a new code
// that stops the old one.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import InviteCode from '../components/InviteCode'
import InviteLink from './InviteLink'

export default function InviteSection({ code, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const newCodeButton = useRef(null)

  // The confirm step goes away: the focus goes back to the button that opened it.
  function closeConfirm() {
    flushSync(() => setConfirming(false))
    newCodeButton.current.focus()
  }

  async function handleNewCode() {
    setError(null)
    try {
      await apiRequest('/group/invite-code', { method: 'POST' })
      closeConfirm()
      onChanged()
    } catch (codeError) {
      setError(codeError.message)
    }
  }

  return (
    <section className="mt-10">
      <h2 className="font-marker text-2xl font-bold">Invite code</h2>
      <p className="mt-1 text-muted">New people join with this code. Only admins see it.</p>
      <div className="mt-4">
        {/* A new code starts with a fresh "Copy" button. */}
        <InviteCode key={code} code={code} />
      </div>
      <p className="mt-6 text-muted">
        Or they scan this with a phone camera. It opens ChoreLog with the code filled in.
      </p>
      <div className="mt-3">
        <InviteLink code={code} />
      </div>
      {confirming ? (
        <ConfirmStep
          confirmLabel="Make a new code"
          onConfirm={handleNewCode}
          onCancel={closeConfirm}
        >
          Make a new code? The old one stops working at once.
        </ConfirmStep>
      ) : (
        <button
          ref={newCodeButton}
          type="button"
          onClick={() => setConfirming(true)}
          className="button-outline mt-3"
        >
          Make a new code
        </button>
      )}
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
