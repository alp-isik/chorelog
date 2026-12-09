// Leave the household. An owner with others in the household must hand
// it over first; the last one out closes it.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'

export default function LeaveSection({ group }) {
  const { user, refreshUser } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const leaveButton = useRef(null)
  const isLastOne = group.members.length === 1
  const mustHandOver = user.role === 'owner' && !isLastOne

  // After the leave, the user has no household, and the guards send them
  // to the start page.
  async function handleLeave() {
    setError(null)
    try {
      await apiRequest('/group/leave', { method: 'POST' })
      await refreshUser()
    } catch (leaveError) {
      setError(leaveError.message)
    }
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancelLeave() {
    flushSync(() => setConfirming(false))
    leaveButton.current.focus()
  }

  let question = `Leave ${group.name}? Your logs stay, but you leave the points list.`
  if (isLastOne) {
    question = `You are the last one here. Leave, and ${group.name} closes: nobody can join it again.`
  }

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">Leave</h2>
      {mustHandOver && (
        <p className="mt-1 text-muted">
          You own this household. To leave it, make someone else the owner first.
        </p>
      )}
      {!mustHandOver && !confirming && (
        <button
          ref={leaveButton}
          type="button"
          onClick={() => setConfirming(true)}
          className="button-danger mt-3 block"
        >
          Leave household
        </button>
      )}
      {!mustHandOver && confirming && (
        <ConfirmStep
          confirmLabel="Leave household"
          danger
          onConfirm={handleLeave}
          onCancel={cancelLeave}
        >
          {question}
        </ConfirmStep>
      )}
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
