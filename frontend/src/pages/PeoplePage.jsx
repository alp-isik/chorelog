// The People page, tab 4: you on top (on a wide window, at the right) with your color, your time off and
// "Log out", then everyone at home with
// their role and what the user may do with them, the button that invites someone, and the rows "Join
// another household" and "Leave household", which are not there in a trial. The gear opens the settings (SettingsPage). The points
// and the streaks are on Points: each fact shows in one place.

import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { adminNames, isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import { GearIcon } from '../components/icons'
import Reloading from '../components/Reloading'
import JoinOtherRow from '../household/JoinOtherRow'
import LeaveRow from '../household/LeaveRow'
import PeopleList from '../household/PeopleList'
import { useHousehold } from '../household/useHousehold'
import YouCard from '../household/YouCard'
import InviteButton from '../invite/InviteButton'
import { codeInSearch } from '../invite/joinLink'
import AppHeader from '../layout/AppHeader'
import HeadingArt from '../layout/HeadingArt'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import { today } from '../time/time'
import '../household/people-wide.css'
import '../layout/page-columns.css'

export default function PeoplePage() {
  const { user } = useAuth()
  const heading = usePageTitle('People')
  // After a change to a person, the focus goes here, by the list.
  const homeHeading = useRef(null)
  const household = useHousehold()
  const daysOff = useFetch('/days-off')
  const todayKey = today(user.group.timeZone)
  const offToday = (daysOff.data?.daysOff ?? [])
    .filter(({ from, to }) => from <= todayKey && to >= todayKey)
    .map(({ userId }) => userId)
  useOpenTabTap(() => {
    household.reload()
    daysOff.reload()
  })
  const { showBriefly } = useMessages()
  const members = household.data?.group.members
  const isAlone = members?.length === 1
  // The people of a trial are invented: none of them needs a role.
  const canMakeAdmins =
    user.role === 'owner' &&
    !user.group.trialEndsAt &&
    members?.some((member) => member.role === 'member')
  const leaveRow = useRef(null)
  // An owner with others at home comes here from an invite, to hand over first (InvitePage).
  const linkCode = codeInSearch(useLocation().search)
  const hasInvite = linkCode !== ''
  const isLoaded = members !== undefined

  useEffect(() => {
    if (hasInvite && isLoaded) {
      leaveRow.current?.scrollIntoView({ block: 'center' })
    }
  }, [hasInvite, isLoaded])

  // changedMe: the change is in the user from /auth/me too: your own role.
  // message: what was done, in words, or null after an error.
  async function handlePeopleChanged({ changedMe, message }) {
    if (message) {
      showBriefly(message)
    }
    if (changedMe) {
      await household.reloadWithUser()
    } else {
      household.reload()
    }
  }

  function peopleAtHome() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-part text-muted">Loading…</p>
    }
    return (
      <>
        {isAlone && (
          <p className="mt-part text-muted">Only you so far. Invite the people you live with.</p>
        )}
        <PeopleList
          members={members}
          me={user}
          offToday={offToday}
          focusAfterChange={homeHeading}
          onChanged={handlePeopleChanged}
        />
        {canMakeAdmins && (
          <p className="border-t-2 border-ink/15 pt-3 text-muted">
            Only admins add and change chores. To make someone an admin, tap their name.
          </p>
        )}
        {!isAdmin(user) && (
          <p className="border-t-2 border-ink/15 pt-3 break-words text-muted">
            To invite someone, ask {adminNames(user, members)}.
          </p>
        )}
        {isAdmin(user) && <InviteButton household={household} />}
        {!user.group.trialEndsAt && (
          <div ref={leaveRow}>
            <JoinOtherRow
              members={members}
              linkCode={linkCode}
              onRefused={household.reloadWithUser}
            />
            <LeaveRow members={members} onRefused={household.reloadWithUser} />
          </div>
        )}
      </>
    )
  }

  const art = <PageArt name="pages/people-fridge" />

  return (
    <main className="page page-with-tabs">
      <AppHeader art={art} />
      <div className="@container">
        {/* The gear is in px, so with large text the heading keeps its room beside it. */}
        <div className="heading-row gap-3">
          <h1 ref={heading} tabIndex={-1} className="page-title min-w-0 @max-[14rem]:text-2xl">
            People
          </h1>
          <HeadingArt>{art}</HeadingArt>
          <Link
            to="/people/settings"
            aria-label="Settings"
            title="Settings"
            className="button-icon ml-auto size-[44px] [&>svg]:size-[24px]"
          >
            <GearIcon />
          </Link>
        </div>
      </div>

      <div className="page-columns">
        <div className="page-side">
          <YouCard
            household={household}
            daysOff={daysOff}
            isOffToday={offToday.includes(user.id)}
          />
        </div>

        <div className="page-main">
          <section className="page-card pb-[16px]">
            <CardHeading ref={homeHeading}>{user.group.name}</CardHeading>
            <Reloading on={household.changing}>{peopleAtHome()}</Reloading>
          </section>
        </div>
      </div>
    </main>
  )
}
