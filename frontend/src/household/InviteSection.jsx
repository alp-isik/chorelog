// Admins only: the invite code with buttons that copy it and its join link,
// the link as a QR code behind a button, and a new code that stops the old
// one. Loads the code itself: the API sends it only to admins.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useHref } from 'react-router'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import CopyButton from '../components/CopyButton'
import ErrorMessage from '../components/ErrorMessage'
import InviteCode from '../components/InviteCode'
import LoadFailed from '../components/LoadFailed'
import { joinPath } from '../joinLink'
import { useFetch } from '../useFetch'
import InviteQr from './InviteQr'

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
  const code = household.data.group.inviteCode
  if (!code) {
    return null
  }
  return <Invite code={code} onChanged={household.reload} />
}

function Invite({ code, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const newCodeButton = useRef(null)
  // useHref adds the folder the app is served from, if it has one.
  const link = window.location.origin + useHref(joinPath(code))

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
        {/* A new code starts with fresh "Copy" buttons. */}
        <InviteCode key={code} code={code}>
          <CopyButton
            text={link}
            label="Copy the link"
            failedLabel="Can't copy here. The link is under the QR code."
          />
        </InviteCode>
      </div>
      <InviteQr link={link} />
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
          className="button-outline mt-3 block"
        >
          Make a new code
        </button>
      )}
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
