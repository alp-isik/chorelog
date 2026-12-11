// The Household page, tab 2: one list of the people, with their points for
// this week, this month, all time or a range of days (highest first), their
// roles and the actions on them. Then the invite code (admins), and the name
// and time zone. The days start in the household's time zone, so everyone
// sees the same totals.

import { useId, useState } from 'react'
import { Link } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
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
  { value: 'range', label: 'Dates', empty: 'No points on these days.' },
]

// A day as the date field and the API write it: "2026-12-07", in this device's time zone.
function toDateText(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// The last 7 days, today included.
function lastSevenDays() {
  const today = new Date()
  const sixDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
  return { from: toDateText(sixDaysAgo), to: toDateText(today) }
}

// What is wrong with a range of days, or null. Two dates in the YYYY-MM-DD
// form sort like the days.
function findRangeError({ from, to }) {
  if (from === '' || to === '') {
    return 'Pick a first and a last day.'
  }
  if (from > to) {
    return 'The first day must not be after the last day.'
  }
  return null
}

// "Since Monday 7 Dec", or "From Monday 7 Dec to Wednesday 9 Dec", read in
// the household's time zone. until is the start of the day after the range.
function periodText({ since, until, timeZone }) {
  if (!since) {
    return 'Every log so far.'
  }
  const format = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone,
  })
  const first = format.format(new Date(since))
  if (!until) {
    return `Since ${first}.`
  }
  // 1 ms before the next day is still the last day.
  const last = format.format(new Date(new Date(until).getTime() - 1))
  if (last === first) {
    return `On ${first}.`
  }
  return `From ${first} to ${last}.`
}

function pointsPath(period, range) {
  if (period === 'range') {
    return `/group/points?period=range&from=${range.from}&to=${range.to}`
  }
  return `/group/points?period=${period}`
}

export default function HouseholdPage() {
  const { user, refreshUser } = useAuth()
  const heading = usePageTitle('Household')
  const [period, setPeriod] = useState('week')
  // The days in the date fields, and the last range without a mistake: the
  // points of that one stay on screen while a field is wrong.
  const [rangeFields, setRangeFields] = useState(lastSevenDays)
  const [shownRange, setShownRange] = useState(rangeFields)
  const rangeError = findRangeError(rangeFields)
  const rangeErrorId = useId()
  const points = useFetch(pointsPath(period, shownRange))
  const household = useFetch('/group')

  // changedMe: the change is in the user from /auth/me too (your own role,
  // the household name and time zone). changedList: the list of people can
  // change (a role, a member left, or the week starts in a new time zone).
  function updateRange(name, value) {
    const next = { ...rangeFields, [name]: value }
    setRangeFields(next)
    if (!findRangeError(next)) {
      setShownRange(next)
    }
  }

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
          <p className="mt-4 text-muted">{periodText(points.data)}</p>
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

      {period === 'range' && (
        <div className="mt-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField
              label="First day"
              type="date"
              min="2000-01-01"
              errorId={rangeError ? rangeErrorId : undefined}
              value={rangeFields.from}
              onChange={(event) => updateRange('from', event.target.value)}
            />
            <FormField
              label="Last day"
              type="date"
              min="2000-01-01"
              errorId={rangeError ? rangeErrorId : undefined}
              value={rangeFields.to}
              onChange={(event) => updateRange('to', event.target.value)}
            />
          </div>
          <ErrorMessage id={rangeErrorId} text={rangeError} className="mt-2" />
        </div>
      )}

      {pointsContent()}
      {householdContent()}
    </main>
  )
}
