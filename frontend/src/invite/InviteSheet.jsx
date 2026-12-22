// The sheet behind "Invite someone", for admins: the join link to send, the code to read
// out, and a new code that stops the old one.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'
import StatusMessage from '../messages/StatusMessage'
import { useStatusText } from '../messages/useStatusText'
import InviteCode from './InviteCode'
import ShareInvite from './ShareInvite'

// household: the loaded /group (useFetch).
export default function InviteSheet({ household, onClose }) {
  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-2 text-muted">Loading…</p>
    }
    const { name, inviteCode } = household.data.group
    // No code: the role changed to member just now, and the page follows soon.
    if (!inviteCode) {
      return null
    }
    return (
      <>
        <p className="mt-2">
          Send the link. Who opens it makes an account and taps “Join household”.
        </p>
        <ShareInvite name={name} code={inviteCode} isMain />
        <p className="mt-5 mb-3">Or read out the code. They type it in after they sign up.</p>
        {/* A new code starts with an empty status line. */}
        <InviteCode key={inviteCode} code={inviteCode} />
        <NewCode onChanged={household.reload} />
      </>
    )
  }

  return (
    <Sheet title="Invite someone" onClose={onClose}>
      {content()}
    </Sheet>
  )
}

// onChanged loads the code again.
function NewCode({ onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const status = useStatusText()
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
      // Here, not at the top of the page: that is behind the sheet.
      status.showBriefly('Made a new code.')
    }
    // Also after an error: the old code may have stopped, and only the answer got lost.
    onChanged()
  }

  return (
    <div className="mt-6 border-t-2 border-ink/15 pt-4">
      <p className="text-muted">Did the code get out? A new one stops the old code and its link.</p>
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
          className="button-text mt-1"
        >
          Make a new code
          <ForwardIcon />
        </button>
      )}
      <StatusMessage text={status.text} className="mt-2" />
      <ErrorMessage text={error?.text} className="mt-3" />
    </div>
  )
}
