// The Household page: the name and time zone, the invite code (admins),
// the people and their roles, and the user's own log out and leave.

import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import HouseholdDetails from '../household/HouseholdDetails'
import InviteSection from '../household/InviteSection'
import MemberList from '../household/MemberList'
import YouSection from '../household/YouSection'
import { useFetch } from '../useFetch'

export default function HouseholdPage() {
  const { user, refreshUser } = useAuth()
  const household = useFetch('/group')

  // The name and the roles also live in the user from /auth/me, so a
  // change to them loads the user again too.
  async function handleChanged({ changedMe = true } = {}) {
    household.reload()
    if (changedMe) {
      await refreshUser()
    }
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-8 text-muted">Loading...</p>
    }
    const { group } = household.data

    return (
      <>
        <HouseholdDetails group={group} canEdit={isAdmin(user)} onSaved={handleChanged} />
        {isAdmin(user) && group.inviteCode && (
          <InviteSection code={group.inviteCode} onChanged={household.reload} />
        )}
        <MemberList members={group.members} me={user} onChanged={handleChanged} />
        <YouSection group={group} />
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-32">
      <AppHeader />
      {content()}
    </main>
  )
}
