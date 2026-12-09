// The Household page, tab 2: each member's points for this week, this
// month or all time, highest first, then the people and their roles, the
// invite code (admins), and the name and time zone. The week and the month
// start in the household's time zone, so everyone sees the same totals.

import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import HouseholdSection from '../household/HouseholdSection'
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
  const { user } = useAuth()
  const heading = usePageTitle('Household')
  const [period, setPeriod] = useState('week')
  const points = useFetch(`/group/points?period=${period}`)
  const household = useFetch('/group')

  function content() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (points.loading) {
      return <p className="mt-6 text-muted">Loading points…</p>
    }
    const { members } = points.data
    // The old data stays on screen while a new period loads, so the
    // texts follow the data, not the picked tab.
    const shown = PERIODS.find((item) => item.value === points.data.period)
    const top = members[0]?.points ?? 0

    if (top === 0) {
      return (
        <div className="mt-6">
          <p className="text-lg text-muted">{shown.empty}</p>
          <Link to="/" className="button-outline mt-3 inline-block">
            Log a chore
          </Link>
        </div>
      )
    }

    return (
      <>
        <p className="mt-4 text-muted">{sinceText(points.data.since, points.data.timeZone)}</p>
        <ol aria-label="Points" className="mt-4 space-y-5">
          {members.map((member) => (
            <li key={member.id}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-lg font-bold">
                  <span className="min-w-0 font-marker break-words">
                    {member.username}
                    {member.id === user.id && (
                      <span className="font-normal text-muted"> (you)</span>
                    )}
                  </span>
                  {member.points === top && (
                    <span className="-rotate-3 bg-sticky px-2 font-marker text-sm text-on-sticky">
                      Top
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-bold">{member.points} pts</span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink"
              >
                <div
                  className="h-full bg-marker"
                  style={{ width: `${(member.points / top) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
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

      {content()}

      {/* A removed member leaves the points list, and a new time zone moves
          the week start: both load the points again. */}
      <HouseholdSection household={household} onPointsChanged={points.reload} />
    </main>
  )
}
