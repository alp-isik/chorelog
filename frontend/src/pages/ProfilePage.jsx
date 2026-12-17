// The profile page: your points and place, your streak, the chores you
// log most, your last logs, and your account (name, email, password, log
// out, leave and delete).

import { ROLE_NAMES } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import LeaveSection from '../household/LeaveSection'
import DeleteAccountSection from '../profile/DeleteAccountSection'
import EmailForm from '../profile/EmailForm'
import LogOutButtons from '../profile/LogOutButtons'
import PasswordForm from '../profile/PasswordForm'
import UsernameForm from '../profile/UsernameForm'
import WeekStrip from '../profile/WeekStrip'
import { USUAL_COUNT, lastSevenDays, placeText, streakDays, usualChores } from '../profile/stats'
import { formatLogTime } from '../tasks/time'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

const RECENT_COUNT = 10

function pointsOf(data, userId) {
  return data.members.find((member) => member.id === userId)?.points ?? 0
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export default function ProfilePage() {
  const { user } = useAuth()
  const heading = usePageTitle('Profile')
  const week = useFetch('/group/points?period=week')
  const month = useFetch('/group/points?period=month')
  const allTime = useFetch('/group/points?period=all')
  const logs = useFetch('/completions')
  const household = useFetch('/group')
  const loads = [week, month, allTime, logs]

  function retry() {
    for (const load of loads) {
      load.reload()
    }
  }

  function stats() {
    const failed = loads.find((load) => load.error)
    if (failed) {
      return <LoadFailed error={failed.error} onRetry={retry} />
    }
    if (loads.some((load) => load.loading)) {
      return <p className="mt-8 text-muted">Loading…</p>
    }

    const timeZone = week.data.timeZone
    const myLogs = logs.data.completions.filter((log) => log.user.id === user.id)
    const streak = streakDays(myLogs, timeZone)
    // Like the chores page: an archived chore takes no place in "Your usual".
    const activeLogs = myLogs.filter((log) => log.task.isActive)
    const usual = usualChores(activeLogs).slice(0, USUAL_COUNT)
    const place = placeText(week.data.members, user.id)

    return (
      <>
        <section className="mt-10">
          <h2 className="font-bold">Points this week</h2>
          <p className="font-marker text-5xl font-bold">{pointsOf(week.data, user.id)} pts</p>
          <p className="text-muted break-words">
            {place ? `${place} in ${user.group.name}` : 'No points yet this week.'}
          </p>
          <dl className="mt-6 grid grid-cols-3 divide-x-2 divide-ink/15 border-y-2 border-ink/15 py-3 text-center">
            <div>
              <dt className="text-sm text-muted">This month</dt>
              <dd className="font-marker text-2xl font-bold">{pointsOf(month.data, user.id)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">All time</dt>
              <dd className="font-marker text-2xl font-bold">{pointsOf(allTime.data, user.id)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Logs</dt>
              <dd className="font-marker text-2xl font-bold">{myLogs.length}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-10">
          <h2 className="font-marker text-2xl font-bold">Streak</h2>
          <p className="mt-1 text-lg">
            {streak === 0
              ? 'No streak yet. Log a chore today to start one.'
              : `${plural(streak, 'day')} in a row`}
          </p>
          <WeekStrip days={lastSevenDays(myLogs, timeZone)} />
        </section>

        <section className="mt-10">
          <h2 className="font-marker text-2xl font-bold">Your usual</h2>
          {usual.length === 0 ? (
            <p className="mt-1 text-muted">
              The chores you log twice or more in 30 days show up here.
            </p>
          ) : (
            <ol className="mt-2 divide-y-2 divide-ink/15">
              {usual.map((chore) => (
                <li key={chore.id} className="flex justify-between gap-3 py-2.5">
                  <span className="min-w-0 font-marker font-bold break-words">{chore.name}</span>
                  <span className="shrink-0 text-muted">{plural(chore.times, 'time')}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="mt-10">
          <h2 className="font-marker text-2xl font-bold">Your logs</h2>
          {myLogs.length === 0 ? (
            <p className="mt-1 text-muted">Nothing logged yet.</p>
          ) : (
            <ul className="mt-2 divide-y-2 divide-ink/15">
              {myLogs.slice(0, RECENT_COUNT).map((log) => (
                <li key={log.id} className="py-2.5">
                  <p className="font-marker font-bold break-words">
                    {log.task.name}
                    {log.option && `: ${log.option.label}`}
                    {log.quantity > 1 && ` ×${log.quantity}`}
                  </p>
                  <p className="text-muted">
                    {formatLogTime(log.completedAt)}, +{log.pointsEarned} pts
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="profile-trophies" className="mx-auto" />
        </div>
      </AppHeader>
      <div className="mt-4 flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-20 shrink-0 -rotate-3 items-center justify-center rounded-sm bg-sticky font-marker text-4xl font-bold text-on-sticky"
        >
          {Array.from(user.username)[0].toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1} className="font-marker text-3xl font-bold break-words">
            {user.username}
          </h1>
          <p className="text-muted break-words">
            {ROLE_NAMES[user.role]} in {user.group.name}
          </p>
        </div>
      </div>

      {stats()}

      <section className="mt-12">
        <h2 className="font-marker text-2xl font-bold">Account</h2>
        {/* A saved name starts the form fresh. The Save button goes away
            with it, so the focus moves to the heading with the new name. */}
        <UsernameForm key={user.username} onSaved={() => heading.current.focus()} />
        <EmailForm />
        <PasswordForm />
        <LogOutButtons />
      </section>

      {household.data && (
        <>
          <LeaveSection group={household.data.group} />
          <DeleteAccountSection group={household.data.group} />
        </>
      )}
    </main>
  )
}
