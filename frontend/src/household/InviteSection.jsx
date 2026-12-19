// Admins only: the invite code with a button that copies it, "Share invite"
// for the join link, and a new code that stops the old one. Loads the code
// itself: the API sends it only to admins.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import InviteCode from '../components/InviteCode'
import LoadFailed from '../components/LoadFailed'
import ShareInvite from '../components/ShareInvite'
import { useMessages, useTellIfGone } from '../messages'
import { useFetch } from '../useFetch'

export default function InviteSection() {
  const household = useFetch('/group')

  if (household.error) {
    return (
      <section className="mt-10">
        <LoadFailed
          title="The invite code did not load."
          error={household.error}
          onRetry={household.reload}
        />
      </section>
    )
  }
  if (household.loading) {
    return null
  }
  // No code: the role changed to member just now, and the page follows soon.
  const { name, inviteCode } = household.data.group
  if (!inviteCode) {
    return null
  }
  return <Invite name={name} code={inviteCode} onChanged={household.reload} />
}

function Invite({ name, code, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()
  const newCodeButton = useRef(null)

  // The confirm step goes away: the focus goes back to the button that opened it.
  function closeConfirm() {
    flushSync(() => {
      setConfirming(false)
      setError(null)
    })
    newCodeButton.current?.focus()
  }

  async function handleNewCode() {
    setError(null)
    try {
      await apiRequest('/group/invite-code', { method: 'POST' })
      closeConfirm()
      showBriefly('Made a new code.')
      onChanged()
    } catch (codeError) {
      setError(codeError.message)
      tellIfGone('Could not make a new code.', codeError)
      // The old code may have stopped, and only the answer got lost.
      onChanged()
    }
  }

  return (
    <section className="mt-10">
      <h2 className="font-marker text-2xl font-bold">Invite code</h2>
      <p className="mt-1 text-muted">New people join with this code. Only admins see it.</p>
      <div className="mt-4">
        {/* A new code starts with an empty status line. */}
        <InviteCode key={code} code={code} />
      </div>
      <ShareInvite name={name} code={code}>
        {!confirming && (
          <button
            ref={newCodeButton}
            type="button"
            onClick={() => setConfirming(true)}
            className="button-outline"
          >
            Make a new code
          </button>
        )}
      </ShareInvite>
      {confirming && (
        <ConfirmStep
          confirmLabel="Make a new code"
          onConfirm={handleNewCode}
          onCancel={closeConfirm}
        >
          Make a new code? The old one stops working at once.
        </ConfirmStep>
      )}
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
