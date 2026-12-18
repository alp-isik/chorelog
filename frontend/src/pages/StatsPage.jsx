// The Stats page, tab 3: the household's chores in numbers. On top a sticky
// note per chore with the day it was last done, newest first. Then the
// period buttons (All, Year, Month, Week, Last week, Dates) and how often each
// chore was done in it, with the change from the period before. A tap on a
// chore opens its page (ChoreStatsPage). Last the link to every log
// (AllLogsPage). The API counts the chores (GET /stats), with the days in the
// household's time zone.

import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import { ForwardIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import { useKeptScroll } from '../keptPlace'
import PeriodPicker from '../period/PeriodPicker'
import { periodText, usePeriod } from '../period/period'
import ChoreCounts from '../stats/ChoreCounts'
import DoneLately from '../stats/DoneLately'
import { EMPTY_TEXTS, totalText } from '../stats/words'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function StatsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Stats')
  const period = usePeriod(
    ['all', 'year', 'month', 'week', 'last-week', 'range'],
    user.group.timeZone,
  )
  const tasks = useFetch('/tasks')
  const stats = useFetch(`/stats?${period.query}`)
  useKeptScroll(!tasks.loading && !stats.loading)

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
        <Reloading on={stats.changing}>
          <div className="mt-4">
            <p className="text-lg text-muted">{EMPTY_TEXTS[data.period]}</p>
            <Link to="/" className="button-outline mt-3 inline-block">
              Log a chore
            </Link>
          </div>
        </Reloading>
      )
    }
    return (
      <Reloading on={stats.changing}>
        <p className="mt-4 text-muted">
          {periodText(data)} {totalText(data)}
        </p>
        <ChoreCounts stats={data} query={period.query} />
      </Reloading>
    )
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

      <DoneLately tasks={tasks} query={period.query} timeZone={user.group.timeZone} />

      <section className="mt-10">
        <h2 className="font-marker text-2xl font-bold">How often</h2>
        <PeriodPicker state={period} legend="Show stats for" />
        {countsContent()}
      </section>

      <Link
        to="/stats/logs"
        state={{ back: `/stats?${period.query}` }}
        className="button-outline mt-10 flex items-center justify-between gap-3 pr-[5px]"
      >
        All logs
        <ForwardIcon />
      </Link>
    </main>
  )
}
