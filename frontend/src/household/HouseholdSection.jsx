// The lower part of the Household page: the people and their roles, the
// invite code (admins), and the name and time zone. `household` is the
// page's useFetch('/group').

import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import LoadFailed from '../components/LoadFailed'
import HouseholdDetails from './HouseholdDetails'
import InviteSection from './InviteSection'
import MemberList from './MemberList'

export default function HouseholdSection({ household, onPointsChanged }) {
  const { user, refreshUser } = useAuth()

  // changedMe: the change is in the user from /auth/me too (your own role,
  // the household name and time zone). changedPoints: the points can change
  // (a member left, or the week starts in a new time zone).
  async function handleChanged({ changedMe, changedPoints }) {
    household.reload()
    if (changedPoints) {
      onPointsChanged()
    }
    if (changedMe) {
      await refreshUser()
    }
  }

  if (household.error) {
    return <LoadFailed error={household.error} onRetry={household.reload} />
  }
  if (household.loading) {
    return <p className="mt-8 text-muted">Loading…</p>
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
