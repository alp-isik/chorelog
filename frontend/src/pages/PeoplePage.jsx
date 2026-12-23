// The People page, tab 4: you on top with your color, then everyone at home with their role
// and what the user may do with them. The plus over them invites someone; for someone who is
// alone it is a big button in words. The gear opens the settings (SettingsPage). The points and the streaks are on Points: each fact shows in
// one place.

import { useRef } from 'react'
import { Link } from 'react-router'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { adminNames, isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import { GearIcon } from '../components/icons'
import PeopleList from '../household/PeopleList'
import YouCard from '../household/YouCard'
import InviteButton from '../invite/InviteButton'
import AppHeader from '../layout/AppHeader'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'

export default function PeoplePage() {
  const { user, refreshUser } = useAuth()
  const heading = usePageTitle('People')
  // After a change to a person, the focus goes here, by the list.
  const homeHeading = useRef(null)
  const household = useFetch('/group')
  useOpenTabTap(household.reload)
  const { showBriefly } = useMessages()
  const members = household.data?.group.members
  const isAlone = members?.length === 1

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

  function peopleAtHome() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-1 text-muted">Loading…</p>
    }
    return (
      <>
        {isAlone && <p className="mt-1 text-muted">Only you so far. Invite who you live with.</p>}
        <PeopleList
          members={members}
          me={user}
          focusAfterChange={homeHeading}
          onChanged={handlePeopleChanged}
        />
        {!isAdmin(user) && (
          <p className="border-t-2 border-ink/15 pt-3 break-words text-muted">
            To invite someone, ask {adminNames(members)}.
          </p>
        )}
        {isAlone && isAdmin(user) && <InviteButton household={household} />}
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader art={<PageArt name="pages/people-fridge" />} />
      <div className="@container mt-4">
        {/* The gear is in px, so with large text the heading keeps its room beside it. As
            high as the row on Stats (EditBar), so the headings of both tabs start level. */}
        <div className="flex min-h-[48px] items-center justify-between gap-3">
          <h1
            ref={heading}
            tabIndex={-1}
            className="min-w-0 font-marker text-4xl font-bold @max-[14rem]:text-2xl"
          >
            People
          </h1>
          <Link
            to="/people/settings"
            aria-label="Settings"
            title="Settings"
            className="button-icon size-[44px] [&>svg]:size-[24px]"
          >
            <GearIcon />
          </Link>
        </div>
      </div>

      <YouCard household={household} />

      <section className="card mt-4">
        {/* As high as the plus, so the list stays in its place when it comes. */}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2
            ref={homeHeading}
            tabIndex={-1}
            className="min-w-0 font-marker text-2xl font-bold break-words"
          >
            {user.group.name}
          </h2>
          {members && !isAlone && isAdmin(user) && <InviteButton household={household} round />}
        </div>
        {peopleAtHome()}
      </section>
    </main>
  )
}
