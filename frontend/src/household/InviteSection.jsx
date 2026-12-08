// Admins only: the invite code, and a new code that stops the old one.

import { useState } from 'react'
import { apiRequest } from '../api'
import InviteCode from '../components/InviteCode'
import ConfirmStep from './ConfirmStep'

export default function InviteSection({ code, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)

  async function handleNewCode() {
    setError(null)
    try {
      await apiRequest('/group/invite-code', { method: 'POST' })
      setConfirming(false)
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
      {confirming ? (
        <ConfirmStep
          confirmLabel="Make a new code"
          onConfirm={handleNewCode}
          onCancel={() => setConfirming(false)}
        >
          Make a new code? The old one stops working at once.
        </ConfirmStep>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="button-outline mt-3">
          Make a new code
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 font-bold text-danger">
          {error}
        </p>
      )}
    </section>
  )
}
