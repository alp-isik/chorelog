// The row "Leave household", at the end of the card with the people. It asks first, in the same
// place. An owner with others in the household must hand it over before: then a line says how. The
// last one out deletes the household, and reads that first.

import { useSave } from '../api/useSave'
import { deletedText, isLastOne, mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import { logsStayText } from '../points/pointsShown'

// members: everyone in the household. onRefused loads them again: the API refuses a leave that
// would delete the household when the question did not say so.
export default function LeaveRow({ members, onRefused }) {
  const { user, leaveHousehold } = useAuth()
  const { name } = user.household
  const { error, setError, save } = useSave()
  const { isOpen, open, close, openButton } = useOpenPart(() => setError(null))

  async function handleLeave() {
    const left = await save(() => leaveHousehold(isLastOne(members)), `Could not leave ${name}.`)
    if (!left) {
      await onRefused()
    }
  }

  if (mustHandOver(user, members)) {
    return (
      <p className="mt-4 border-t-2 border-ink/15 pt-3 text-muted">
        To leave or to join another household, make someone else the owner first: tap their name
        above.
      </p>
    )
  }

  let question = `Leave ${name}? ${logsStayText(user)}`
  let confirmLabel = 'Leave household'
  if (isLastOne(members)) {
    question = `Leave ${name}? ${deletedText(name)}`
    confirmLabel = 'Leave and delete it'
  }

  // The card has 4 px under the row. What stands in its place needs the usual 16.
  return (
    <div className={`mt-4 border-t-2 border-ink/15 ${isOpen || error ? 'pt-[4px]' : '-mb-[12px]'}`}>
      {isOpen ? (
        <ConfirmStep confirmLabel={confirmLabel} danger onConfirm={handleLeave} onCancel={close}>
          {question}
        </ConfirmStep>
      ) : (
        <button ref={openButton} type="button" onClick={open} className="button-row">
          Leave household
          <ForwardIcon />
        </button>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </div>
  )
}
