// The Household page, tab 2: the fridge at the top, then the house card (the
// cottage, the household's name as the h1, the time zone, and for admins the
// edit button). Then the "Points" heading with a podium of the top 3 beside
// it, and one list of the people on a pinned note, with their points for
// this week, this month, all time or a range of days (highest first), their
// roles and the actions on them. Last, the invite code (admins). The days
// start in the household's time zone, so everyone sees the same totals.

import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import Podium from '../art/Podium'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import LoadFailed from '../components/LoadFailed'
import { CalendarIcon } from '../components/icons'
import HouseCard from '../household/HouseCard'
import InviteSection from '../household/InviteSection'
import MemberList from '../household/MemberList'
import '../points/points-note.css'
import { useFetch } from '../useFetch'
import { dayBefore, dayKey } from '../profile/stats'
import { usePageTitle } from '../usePageTitle'

// From big to small, then the days picked by hand, which show as a calendar.
const PERIODS = [
  { value: 'all', label: 'All', empty: 'No points yet.' },
  { value: 'month', label: 'Month', empty: 'No points yet this month.' },
  { value: 'week', label: 'Week', empty: 'No points yet this week.' },
  { value: 'range', label: 'Dates', empty: 'No points on these days.', Icon: CalendarIcon },
]

// The days the Dates choice opens on: the last 7 days in the household's
// time zone, today included, as the date fields and the API write them.
function lastWeekRange(timeZone) {
  const to = dayKey(new Date(), timeZone)
  let from = to
  for (let i = 0; i < 6; i += 1) {
    from = dayBefore(from)
  }
  return { from, to }
}

// A day outside these years is a typing mistake, also one on its way to the
// right year (0002, 0020, 0202, or 20261 in a field that takes 5 digits),
// so it is not sent. The API takes the same years.
const EARLIEST_DAY = '2000-01-01'
const LATEST_DAY = '2999-12-31'
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isDayInYears(day) {
  if (!DAY_PATTERN.test(day)) {
    return false
  }
  if (day < EARLIEST_DAY || day > LATEST_DAY) {
    return false
  }
  return true
}

// What is wrong with a range of days, or null. Two dates in the YYYY-MM-DD
// form sort like the days.
function findRangeError({ from, to }) {
  if (from === '' || to === '') {
    return 'Pick a first and a last day.'
  }
  if (!isDayInYears(from) || !isDayInYears(to)) {
    return 'Pick days from the years 2000 to 2999.'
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
  const heading = usePageTitle(`${user.group.name} - Household`)
  // After a change to a person, the focus goes here, by the list.
  const pointsHeading = useRef(null)
  const [period, setPeriod] = useState('week')
  // The days in the date fields, and the last range without a mistake: the
  // points of that one stay on screen while a field is wrong.
  const [typedRange, setTypedRange] = useState(() => lastWeekRange(user.group.timeZone))
  const [lastValidRange, setLastValidRange] = useState(typedRange)
  const rangeError = findRangeError(typedRange)
  const rangeErrorId = useId()
  const fieldErrorId = rangeError ? rangeErrorId : undefined
  const points = useFetch(pointsPath(period, lastValidRange))

  function updateRange(name, value) {
    const next = { ...typedRange, [name]: value }
    setTypedRange(next)
    if (!findRangeError(next)) {
      setLastValidRange(next)
    }
  }

  // changedMe: the change is in the user from /auth/me too (your own role,
  // the household name and time zone). changedList: the list of people can
  // change (a role, a member left, or the week starts in a new time zone).
  async function handleChanged({ changedMe, changedList }) {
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
        <div className="points-note note-tall note-colors mt-5 px-4 pt-2 pb-3">
          <span aria-hidden="true" className="note-pins" />
          <MemberList
            members={members}
            me={user}
            focusAfterChange={pointsHeading}
            onChanged={handleChanged}
          />
        </div>
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="household-fridge" className="mx-auto" />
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

      <fieldset className="mt-4">
        <legend className="sr-only">Show points for</legend>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((item) => (
            <label
              key={item.value}
              title={item.Icon ? item.label : undefined}
              className={item.Icon ? 'choice grid place-items-center' : 'choice'}
            >
              <input
                type="radio"
                name="period"
                value={item.value}
                checked={period === item.value}
                onChange={() => setPeriod(item.value)}
                className="sr-only"
              />
              {item.Icon ? (
                <>
                  <item.Icon />
                  <span className="sr-only">{item.label}</span>
                </>
              ) : (
                item.label
              )}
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
              min={EARLIEST_DAY}
              max={LATEST_DAY}
              errorId={fieldErrorId}
              value={typedRange.from}
              onChange={(event) => updateRange('from', event.target.value)}
            />
            <FormField
              label="Last day"
              type="date"
              min={EARLIEST_DAY}
              max={LATEST_DAY}
              errorId={fieldErrorId}
              value={typedRange.to}
              onChange={(event) => updateRange('to', event.target.value)}
            />
          </div>
        </div>
      )}
      {/* Always on the page, so a screen reader reads each new message. */}
      <ErrorMessage
        id={rangeErrorId}
        text={period === 'range' ? rangeError : null}
        className="mt-2"
      />

      {pointsContent()}
      {/* Waits for the points list above it, so it does not jump down. It
          still shows when the points fail. */}
      {isAdmin(user) && !points.loading && <InviteSection />}
    </main>
  )
}
