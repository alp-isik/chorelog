// The Household page, under the Chores tab: opened from the household's name on
// Chores, and the arrow goes back there. The cottage at the top, the name as the
// h1 and the time zone (admins edit both), the people with their roles and the
// actions on them, the invite code (admins), and leaving. Everyone's points
// are on the Points tab.

import { useRef } from 'react'
import { useLocation } from 'react-router'
import Cottage from '../art/Cottage'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import HouseholdHeading from '../household/HouseholdHeading'
import InviteSection from '../household/InviteSection'
import LeaveSection from '../household/LeaveSection'
import PeopleList from '../household/PeopleList'
import { useMessages } from '../messages'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function HouseholdPage() {
  const { user, refreshUser } = useAuth()
  const { state } = useLocation()
  const heading = usePageTitle(`${user.group.name} - Household`)
  // After a change to a person, the focus goes here, by the list.
  const peopleHeading = useRef(null)
  const household = useFetch('/group')
  const { showBriefly } = useMessages()

  // changedMe: the change is in the user from /auth/me too: your own role.
  // message: what was done, in words, or null after an error.
  async function handlePeopleChanged({ changedMe, message }) {
    if (message) {
      showBriefly(message)
    }
    household.reload()
    if (changedMe) {
      await refreshUser()
    }
  }

  // The name and the time zone are in the user.
  async function handleHouseSaved(message) {
    showBriefly(message)
    await refreshUser()
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    const { members, inviteCode } = household.data.group
    return (
      <>
        <section className="card mt-4">
          <h2 ref={peopleHeading} tabIndex={-1} className="font-marker text-2xl font-bold">
            People
          </h2>
          <PeopleList
            members={members}
            me={user}
            focusAfterChange={peopleHeading}
            onChanged={handlePeopleChanged}
          />
        </section>
        {/* No code: the role changed to member just now, and the user follows soon. */}
        {isAdmin(user) && inviteCode && (
          <InviteSection name={user.group.name} code={inviteCode} onChanged={household.reload} />
        )}
        <LeaveSection name={user.group.name} members={members} />
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <Cottage />
        </div>
      </AppHeader>
      {/* From the user, which /auth/me loads, so it needs no load of its own. */}
      <HouseholdHeading
        group={user.group}
        heading={heading}
        back={state?.back ?? '/'}
        canEdit={isAdmin(user)}
        onSaved={handleHouseSaved}
      />
      {content()}
    </main>
  )
}
