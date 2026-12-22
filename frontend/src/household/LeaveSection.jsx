// Leave the household. An owner with others in the household must hand
// it over first; the last one out closes it.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../messages/ErrorMessage'

// name: the household's. members: everyone in it.
export default function LeaveSection({ name, members }) {
  const { user, refreshUser } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const leaveButton = useRef(null)
  const isLastOne = members.length === 1
  const handOverFirst = mustHandOver(user, members)

  // After the leave, the user has no household, and the guards send them
  // to the start page.
  function handleLeave() {
    return save(async () => {
      await apiRequest('/group/leave', { method: 'POST' })
      await refreshUser()
    }, `Could not leave ${name}.`)
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancelLeave() {
    flushSync(() => {
      setConfirming(false)
      setError(null)
    })
    leaveButton.current.focus()
  }

  let question = `Leave ${name}? Your logs stay, but you leave the points list.`
  if (isLastOne) {
    question = `You are the last one here. Leave, and ${name} closes: nobody can join it again.`
  }

  return (
    <section className="card mt-4">
      <h2 className="font-marker text-2xl font-bold">Leave</h2>
      {handOverFirst && (
        <p className="mt-1 text-muted">
          You own this household. To leave it, make someone else the owner first.
        </p>
      )}
      {!handOverFirst && !confirming && (
        <button
          ref={leaveButton}
          type="button"
          onClick={() => setConfirming(true)}
          className="button-danger mt-3 w-full"
        >
          Leave household
        </button>
      )}
      {!handOverFirst && confirming && (
        <ConfirmStep
          confirmLabel="Leave household"
          danger
          onConfirm={handleLeave}
          onCancel={cancelLeave}
        >
          {question}
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </section>
  )
}
