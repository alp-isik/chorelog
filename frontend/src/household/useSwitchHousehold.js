// "Leave The Treehouse and join Flat 4B?": the question for someone who has a household already, with
// what happens to it, and the change itself. It is on People (JoinOtherRow) and on the page of an
// invite link (InvitePage).

import { useNavigate } from 'react-router'
import { useSave } from '../api/useSave'
import { deletedText, isLastOne } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { logsStayText } from '../points/pointsShown'

// code, name: of the household to join. members: everyone in the old one. onRefused loads them again:
// the API refuses a change that would delete the old household when the question did not say so.
export function useSwitchHousehold({ code, name, members, onRefused }) {
  const { user, switchHousehold } = useAuth()
  const navigate = useNavigate()
  const { error, saving, save } = useSave()
  const oldName = user.household.name
  const deletesHousehold = isLastOne(members)

  async function leaveAndJoin() {
    const hasMoved = await save(
      () => switchHousehold(code, deletesHousehold),
      `Could not join ${name}.`,
    )
    if (hasMoved) {
      navigate('/', { replace: true })
    } else {
      await onRefused()
    }
  }

  return {
    question: `Leave ${oldName} and join ${name}?`,
    oldHome: deletesHousehold ? deletedText(oldName) : logsStayText(user),
    deletesHousehold,
    leaveAndJoin,
    saving,
    error,
  }
}
