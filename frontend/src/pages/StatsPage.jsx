// The Stats page, tab 2: the household's chores in numbers. On top a sticky
// note per chore with the day it was last done, longest ago first. Then the
// period buttons (All, Year, Month, Week, Dates) and how often each chore and
// option was logged in it, by whom, and the change from the period before.
// Last the log book: what the household logged in the last 7 days, with Undo
// for your own logs and Remove for an admin, for 24 hours. The API counts
// the logs (GET /stats), with the days in the household's time zone.

import { useRef } from 'react'
import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PeriodPicker from '../period/PeriodPicker'
import { periodText, usePeriod } from '../period/period'
import ChoreCounts from '../stats/ChoreCounts'
import { totalText } from '../stats/compare'
import LastDoneNotes from '../stats/LastDoneNotes'
import RecentLogs from '../tasks/RecentLogs'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

// What the page says when nothing was logged in the period.
const EMPTY_TEXTS = {
  all: 'Nothing logged yet.',
  year: 'Nothing logged yet this year.',
  month: 'Nothing logged yet this month.',
  week: 'Nothing logged yet this week.',
  range: 'Nothing logged on these days.',
}

export default function StatsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Stats')
  // After an undo in the log book, the row goes away: the focus goes here.
  const logsHeading = useRef(null)
  const period = usePeriod(['all', 'year', 'month', 'week', 'range'], user.group.timeZone)
  const tasks = useFetch('/tasks')
  const stats = useFetch(`/stats?${period.query}`)
  const logs = useFetch('/completions?days=7')

  // An undo changes the log book, the counts and the last done days.
  function handleUndone() {
    logs.reload()
    stats.reload()
    tasks.reload()
    logsHeading.current.focus({ preventScroll: true })
  }

  function lastDoneContent() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (tasks.loading) {
      return <p className="mt-2 text-muted">Loading…</p>
    }
    return <LastDoneNotes tasks={tasks.data.tasks} />
  }

  function countsContent() {
    if (stats.error) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    if (stats.loading) {
      return <p className="mt-4 text-muted">Loading…</p>
    }
    // The old numbers stay on screen while a new period loads, so the texts
    // follow the data, not the picked button.
    const data = stats.data
    if (data.chores.length === 0) {
      return (
        <div className="mt-4">
          <p className="text-lg text-muted">{EMPTY_TEXTS[data.period]}</p>
          <Link to="/" className="button-outline mt-3 inline-block">
            Log a chore
          </Link>
        </div>
      )
    }
    return (
      <>
        <p className="mt-4 text-muted">
          {periodText(data)} {totalText(data)}
        </p>
        <ChoreCounts stats={data} />
      </>
    )
  }

  function logsContent() {
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    if (logs.loading) {
      return <p className="mt-4 text-muted">Loading…</p>
    }
    return <RecentLogs logs={logs.data.completions} user={user} onUndone={handleUndone} />
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="stats-clipboard" className="mx-auto" />
        </div>
      </AppHeader>
      <p className="mt-1 font-marker text-lg font-bold break-words">{user.group.name}</p>
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Stats
      </h1>

      <section className="mt-6">
        <h2 className="font-marker text-2xl font-bold">Last done</h2>
        {lastDoneContent()}
      </section>

      <section className="mt-10">
        <h2 className="font-marker text-2xl font-bold">How often</h2>
        <PeriodPicker state={period} legend="Show stats for" />
        {countsContent()}
      </section>

      <section className="mt-10">
        <h2 ref={logsHeading} tabIndex={-1} className="font-marker text-2xl font-bold">
          Last 7 days
        </h2>
        {logsContent()}
      </section>
    </main>
  )
}
