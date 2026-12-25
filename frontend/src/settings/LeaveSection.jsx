// Leave the household, in the settings. An owner with others in the household must hand
// it over first, on People. The last one out deletes it, and reads that first.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSave } from '../api/useSave'
import { deletedText, isLastOne, mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon } from '../components/icons'
import PageLink from '../components/PageLink'
import ErrorMessage from '../messages/ErrorMessage'

// members: everyone in the household, or undefined while they load. onRefused loads them again: the
// API refuses a leave that would delete the household when the question did not say so.
export default function LeaveSection({ members, onRefused }) {
  const { user, leaveHousehold } = useAuth()
  const { name } = user.group
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const leaveButton = useRef(null)

  async function handleLeave() {
    const left = await save(() => leaveHousehold(isLastOne(members)), `Could not leave ${name}.`)
    if (!left) {
      await onRefused()
    }
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancelLeave() {
    flushSync(() => {
      setConfirming(false)
      setError(null)
    })
    leaveButton.current.focus()
  }

  if (mustHandOver(user, members)) {
    return (
      <section className="card mt-4">
        <h3 className="font-marker text-xl font-bold">Leave household</h3>
        <p className="mt-1 text-muted">
          You own this household. To leave it, make someone else the owner first.
        </p>
        <PageLink to="/people">Go to People</PageLink>
      </section>
    )
  }

  let question = `Leave ${name}? Your logs stay, but you leave the points list.`
  let confirmLabel = 'Leave household'
  if (isLastOne(members)) {
    question = `Leave ${name}? ${deletedText(name)}`
    confirmLabel = 'Leave and delete it'
  }

  return (
    <section className={`card mt-4 pt-[4px] ${confirming ? '' : 'pb-[4px]'}`}>
      {confirming ? (
        <ConfirmStep
          confirmLabel={confirmLabel}
          danger
          onConfirm={handleLeave}
          onCancel={cancelLeave}
        >
          {question}
        </ConfirmStep>
      ) : (
        <button
          ref={leaveButton}
          type="button"
          onClick={() => setConfirming(true)}
          className="button-row text-danger"
        >
          Leave household
          <ForwardIcon />
        </button>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </section>
  )
}
