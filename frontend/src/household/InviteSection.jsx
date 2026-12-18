// Admins only: the invite code with a button that copies it, "Share invite"
// for the join link, and a new code that stops the old one. Loads the code
// itself: the API sends it only to admins.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useHref } from 'react-router'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import InviteCode from '../components/InviteCode'
import LoadFailed from '../components/LoadFailed'
import StatusMessage from '../components/StatusMessage'
import { joinPath } from '../joinLink'
import { useFetch } from '../useFetch'
import { useStatusText } from '../useStatusText'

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
  const shareStatus = useStatusText()
  const newCodeButton = useRef(null)
  // useHref adds the folder the app is served from, if it has one.
  const link = window.location.origin + useHref(joinPath(code))

  // The phone's share menu where there is one, else the link is copied.
  async function handleShare() {
    shareStatus.show(null)
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join us on ChoreLog',
          text: `Join ${name} on ChoreLog with the code ${code}.`,
          url: link,
        })
        return
      } catch (shareError) {
        // The person closed the share menu: nothing more to do.
        if (shareError.name === 'AbortError') {
          return
        }
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      shareStatus.showBriefly('Link copied')
    } catch {
      shareStatus.show("Can't share or copy here. Send the code instead.")
    }
  }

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
        {/* A new code starts with an empty status line. */}
        <InviteCode key={code} code={code} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={handleShare} className="button-outline">
          Share invite
        </button>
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
      </div>
      <StatusMessage text={shareStatus.text} className="mt-2" />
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
