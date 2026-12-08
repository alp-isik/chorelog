// The lower part of the Household page: the people and their roles, the
// invite code (admins), and the name and time zone. `household` is the
// page's useFetch('/group').

import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import LoadFailed from '../components/LoadFailed'
import HouseholdDetails from './HouseholdDetails'
import InviteSection from './InviteSection'
import MemberList from './MemberList'

export default function HouseholdSection({ household }) {
  const { user, refreshUser } = useAuth()

  // The name and the roles also live in the user from /auth/me, so a
  // change to them loads the user again too.
  async function handleChanged({ changedMe = true } = {}) {
    household.reload()
    if (changedMe) {
      await refreshUser()
    }
  }

  if (household.error) {
    return <LoadFailed error={household.error} onRetry={household.reload} />
  }
  if (household.loading) {
    return <p className="mt-8 text-muted">Loading...</p>
  }
  const { group } = household.data

  return (
    <>
      <MemberList members={group.members} me={user} onChanged={handleChanged} />
      {isAdmin(user) && group.inviteCode && (
        <InviteSection code={group.inviteCode} onChanged={household.reload} />
      )}
      <HouseholdDetails group={group} canEdit={isAdmin(user)} onSaved={handleChanged} />
    </>
  )
}
