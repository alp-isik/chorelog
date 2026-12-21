// The Household page, tab 2: the fridge at the top, then the house card (the
// cottage, the household's name as the h1, the time zone, and for admins the
// edit button). Then the "Points" heading with a podium of the top 3 beside
// it, and one list of the people on a pinned note, with their points for
// the period in the heading under it (highest first), their roles and the
// actions on them. The page opens on the period that this person picked last on
// this phone, here or on the note on Chores. Last, the invite code (admins).
// The days start in the household's time zone, so everyone sees the same
// totals.

import { useRef } from 'react'
import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import Podium from '../art/Podium'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import HouseCard from '../household/HouseCard'
import InviteSection from '../household/InviteSection'
import MemberList from '../household/MemberList'
import { useMessages } from '../messages'
import PeriodHeading from '../period/PeriodHeading'
import { periodText, usePeriod } from '../period/period'
import '../points/points-note.css'
import { FIRST_POINTS_PERIOD, POINTS_PERIOD } from '../points/pointsPeriod'
import { EMPTY_TEXTS } from '../points/words'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function HouseholdPage() {
  const { user, refreshUser } = useAuth()
  const heading = usePageTitle(`${user.group.name} - Household`)
  // After a change to a person, the focus goes here, by the list.
  const pointsHeading = useRef(null)
  const period = usePeriod(user.group.timeZone, {
    rememberAs: POINTS_PERIOD,
    userId: user.id,
    start: FIRST_POINTS_PERIOD,
  })
  const points = useFetch(`/group/points?${period.query}`)
  const { showBriefly } = useMessages()

  // changedMe: the change is in the user from /auth/me too (your own role,
  // the household name and time zone). changedList: the list of people can
  // change (a role, a member left, or the week starts in a new time zone).
  // message: what was done, in words, or null after an error.
  async function handleChanged({ changedMe, changedList, message: done }) {
    if (done) {
      showBriefly(done)
    }
    if (changedList) {
      points.reload()
    }
    if (changedMe) {
      await refreshUser()
    }
  }

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (points.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    const { members } = points.data
    // The old data stays on screen while a new period loads, so the
    // texts follow the data, not the picked tab.
    const top = members[0]?.points ?? 0

    return (
      <Reloading on={points.changing}>
        {top === 0 ? (
          <div className="mt-2">
            <p className="text-lg text-muted">{EMPTY_TEXTS[points.data.period]}</p>
            <Link to="/" className="button-outline mt-3 inline-block">
              Log a chore
            </Link>
          </div>
        ) : (
          periodText(points.data) && <p className="mt-2 text-muted">{periodText(points.data)}</p>
        )}
        <div className="points-note note-tall note-colors mt-5 px-4 pt-2 pb-3">
          <span aria-hidden="true" className="note-pins" />
          <MemberList
            members={members}
            me={user}
            focusAfterChange={pointsHeading}
            onChanged={handleChanged}
          />
        </div>
      </Reloading>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="pages/household-fridge" className="mx-auto" />
        </div>
      </AppHeader>
      {/* From the user, which /auth/me loads, so it needs no load of its own. */}
      <HouseCard
        group={user.group}
        heading={heading}
        canEdit={isAdmin(user)}
        onSaved={handleChanged}
      />

      {/* The podium stands on the heading's baseline, so it adds little height. */}
      <div className="mt-4 flex items-baseline-last gap-20">
        <h2 ref={pointsHeading} tabIndex={-1} className="min-w-0 font-marker text-4xl font-bold">
          Points
        </h2>
        {/* While a new period loads, the podium shows the last one, like the list. */}
        <Podium members={points.data?.members ?? []} />
      </div>

      <PeriodHeading state={period} label="Show points for" />

      {pointsContent()}
      {/* Waits for the points list above it, so it does not jump down. It
          still shows when the points fail. */}
      {isAdmin(user) && !points.loading && <InviteSection />}
    </main>
  )
}
