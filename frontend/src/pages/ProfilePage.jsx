// The profile page, all about you, in three cards: your name with your color,
// your streak, and the prizes for days in a row. The gear opens the account
// settings (AccountSettingsPage). Your role is on the Household page, your
// points on Points, your logs on Stats: each fact shows in one place.

import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import { GearIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import { markOf } from '../people/markOf'
import ColorPicker from '../profile/ColorPicker'
import Prizes from '../profile/Prizes'
import { lastSevenDays, longestStreak, streakDays } from '../profile/streak'
import WeekStrip from '../profile/WeekStrip'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

function daysText(days) {
  return `${days} day${days === 1 ? '' : 's'}`
}

export default function ProfilePage() {
  const { user } = useAuth()
  const heading = usePageTitle('Profile')
  const logs = useFetch('/completions')
  // The colors that the others have.
  const household = useFetch('/group')
  const { letters, fill, text } = markOf(user, [user])

  function streakText(streak) {
    if (logs.loading) {
      return 'Loading…'
    }
    if (streak === 0) {
      return 'No streak yet. Log a chore.'
    }
    return `${daysText(streak)} in a row`
  }

  function streakCards() {
    if (logs.error) {
      return (
        <section className="card mt-4">
          <h2 className="font-marker text-2xl font-bold">Streak</h2>
          <LoadFailed error={logs.error} onRetry={logs.reload} />
        </section>
      )
    }
    // While the logs load, the cards show no day and no prize yet, in their full
    // size, so nothing jumps.
    const { timeZone } = user.group
    const myLogs = (logs.data?.completions ?? []).filter((log) => log.user.id === user.id)
    const streak = streakDays(myLogs, timeZone)
    const longest = longestStreak(myLogs, timeZone)

    return (
      <>
        <section className="card mt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="font-marker text-2xl font-bold">Streak</h2>
            {longest > streak && <p className="text-muted">Longest: {daysText(longest)}</p>}
          </div>
          <p className="mt-1 text-lg">{streakText(streak)}</p>
          <div aria-hidden={logs.loading}>
            <WeekStrip days={lastSevenDays(myLogs, timeZone)} />
          </div>
        </section>
        <section aria-busy={logs.loading} className="card mt-4">
          <Prizes streak={streak} longest={longest} />
        </section>
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="pages/profile-trophies" className="mx-auto" />
        </div>
      </AppHeader>

      <section className="card @container mt-4">
        {/* With large text, the name goes under the mark: it has no room beside it. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span
            aria-hidden="true"
            className={`flex size-16 shrink-0 -rotate-3 items-center justify-center rounded-sm font-marker text-3xl font-bold ${fill} ${text}`}
          >
            {letters}
          </span>
          <h1
            ref={heading}
            tabIndex={-1}
            className="min-w-0 flex-1 font-marker text-4xl font-bold break-words @max-[14rem]:order-last @max-[14rem]:basis-full @max-[14rem]:text-3xl"
          >
            {user.username}
          </h1>
          <Link
            to="/profile/settings"
            aria-label="Account settings"
            title="Account settings"
            className="button-icon ml-auto"
          >
            <GearIcon />
          </Link>
        </div>
        <ColorPicker household={household} />
      </section>

      {streakCards()}
    </main>
  )
}
