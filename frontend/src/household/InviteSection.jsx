// Admins only: the invite code with a button that copies it, "Share invite"
// for the join link, and a new code that stops the old one.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import ConfirmStep from '../components/ConfirmStep'
import InviteCode from '../invite/InviteCode'
import ShareInvite from '../invite/ShareInvite'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'

// name: the household's. onChanged loads the code again.
export default function InviteSection({ name, code, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const { showBriefly } = useMessages()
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
    const made = await save(
      () => apiRequest('/group/invite-code', { method: 'POST' }),
      'Could not make a new code.',
    )
    if (made) {
      closeConfirm()
      showBriefly('Made a new code.')
    }
    // Also after an error: the old code may have stopped, and only the answer got lost.
    onChanged()
  }

  return (
    <section className="card mt-4">
      <h2 className="font-marker text-2xl font-bold">Invite code</h2>
      <p className="mt-1 text-muted">New people join with it. Only admins see it.</p>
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
      <ErrorMessage text={error?.text} className="mt-3" />
    </section>
  )
}
