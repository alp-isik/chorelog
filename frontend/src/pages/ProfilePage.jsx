// The profile page: your name, with your letter in your color, and your streak.
// The gear by your name opens the account settings (AccountSettingsPage). Your
// points are on Household, your logs on Stats, and your usual chores on Chores: a
// number shows in one place.

import { Link } from 'react-router'
import { ROLE_NAMES } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import { GearIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import WeekStrip from '../profile/WeekStrip'
import { lastSevenDays, streakDays } from '../profile/streak'
import { markOf } from '../people/markOf'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

function streakText(days) {
  if (days === 0) {
    return 'No streak yet. Log a chore today to start one.'
  }
  return `${days} day${days === 1 ? '' : 's'} in a row`
}

export default function ProfilePage() {
  const { user } = useAuth()
  const heading = usePageTitle('Profile')
  const logs = useFetch('/completions')
  const { letters, fill, text } = markOf(user, [user])

  function streakContent() {
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    if (logs.loading) {
      return <p className="mt-1 text-muted">Loading…</p>
    }
    const { timeZone } = user.group
    const myLogs = logs.data.completions.filter((log) => log.user.id === user.id)
    return (
      <>
        <p className="mt-1 text-lg">{streakText(streakDays(myLogs, timeZone))}</p>
        <WeekStrip days={lastSevenDays(myLogs, timeZone)} />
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
      <div className="mt-4 flex items-center gap-4">
        <span
          aria-hidden="true"
          className={`flex size-20 shrink-0 -rotate-3 items-center justify-center rounded-sm font-marker text-4xl font-bold ${fill} ${text}`}
        >
          {letters}
        </span>
        <div className="min-w-0 flex-1">
          <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold break-words">
            {user.username}
          </h1>
          <p className="text-muted break-words">
            {ROLE_NAMES[user.role]} in {user.group.name}
          </p>
        </div>
        <Link
          to="/profile/settings"
          aria-label="Account settings"
          title="Account settings"
          className="button-icon"
        >
          <GearIcon />
        </Link>
      </div>

      <section className="mt-10">
        <h2 className="font-marker text-2xl font-bold">Streak</h2>
        {streakContent()}
      </section>
    </main>
  )
}
