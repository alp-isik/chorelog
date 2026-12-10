// The Household page, tab 2: one list of the people, with their points for
// this week, this month or all time (highest first), their roles and the
// actions on them. Then the invite code (admins), and the name and time
// zone. The week and the month start in the household's time zone, so
// everyone sees the same totals.

import { useState } from 'react'
import { Link } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import HouseholdDetails from '../household/HouseholdDetails'
import InviteSection from '../household/InviteSection'
import MemberList from '../household/MemberList'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

const PERIODS = [
  { value: 'week', label: 'Week', empty: 'No points yet this week.' },
  { value: 'month', label: 'Month', empty: 'No points yet this month.' },
  { value: 'all', label: 'All time', empty: 'No points yet.' },
]

// "Since Monday 7 Dec", read in the household's time zone.
function sinceText(since, timeZone) {
  if (!since) {
    return 'Every log so far.'
  }
  const format = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone,
  })
  return `Since ${format.format(new Date(since))}.`
}

export default function HouseholdPage() {
  const { user, refreshUser } = useAuth()
  const heading = usePageTitle('Household')
  const [period, setPeriod] = useState('week')
  const points = useFetch(`/group/points?period=${period}`)
  const household = useFetch('/group')

  // changedMe: the change is in the user from /auth/me too (your own role,
  // the household name and time zone). changedList: the list of people can
  // change (a role, a member left, or the week starts in a new time zone).
  async function handleChanged({ changedMe, changedList }) {
    household.reload()
    if (changedList) {
      points.reload()
    }
    if (changedMe) {
      await refreshUser()
    }
  }

  // The points and the household load on their own, so one that fails
  // does not hide the other: the invite code still shows when the points
  // fail.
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
    const shown = PERIODS.find((item) => item.value === points.data.period)
    const top = members[0]?.points ?? 0

    return (
      <>
        {top === 0 ? (
          <div className="mt-6">
            <p className="text-lg text-muted">{shown.empty}</p>
            <Link to="/" className="button-outline mt-3 inline-block">
              Log a chore
            </Link>
          </div>
        ) : (
          <p className="mt-4 text-muted">{sinceText(points.data.since, points.data.timeZone)}</p>
        )}
        <MemberList
          members={members}
          me={user}
          focusAfterChange={heading}
          onChanged={handleChanged}
        />
      </>
    )
  }

  function householdContent() {
    if (household.error) {
      return (
        <LoadFailed
          title="The household details did not load."
          error={household.error}
          onRetry={household.reload}
        />
      )
    }
    // Waits for the points list above it too, so it does not jump down.
    if (household.loading || points.loading) {
      return null
    }
    const { group } = household.data

    return (
      <>
        {isAdmin(user) && group.inviteCode && (
          <InviteSection code={group.inviteCode} onChanged={household.reload} />
        )}
        <HouseholdDetails group={group} canEdit={isAdmin(user)} onSaved={handleChanged} />
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-32">
      <AppHeader />
      <p className="mt-8 font-marker text-lg font-bold break-words">{user.group.name}</p>
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Points
      </h1>

      <fieldset className="mt-4">
        <legend className="sr-only">Show points for</legend>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((item) => (
            <label key={item.value} className="choice">
              <input
                type="radio"
                name="period"
                value={item.value}
                checked={period === item.value}
                onChange={() => setPeriod(item.value)}
                className="sr-only"
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      {pointsContent()}
      {householdContent()}
    </main>
  )
}
