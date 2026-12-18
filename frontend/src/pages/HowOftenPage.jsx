// How often each chore was done in a period, opened from Stats: the period
// buttons (All, Year, Month, Week, Last week, Dates), then the chores, most
// first, with the change from the period before. The page opens on the period that
// this person picked last on this phone. A tap on a chore opens its page
// (ChoreStatsPage). The API counts the chores (GET /stats), with the days in the
// household's time zone.

import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PageHeading from '../components/PageHeading'
import Reloading from '../components/Reloading'
import { useKeptScroll } from '../keptPlace'
import PeriodPicker from '../period/PeriodPicker'
import { periodText, usePeriod } from '../period/period'
import ChoreCounts from '../stats/ChoreCounts'
import { EMPTY_TEXTS, totalText } from '../stats/words'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function HowOftenPage() {
  const { user } = useAuth()
  const { state } = useLocation()
  const heading = usePageTitle('How often')
  const period = usePeriod(
    ['all', 'year', 'month', 'week', 'last-week', 'range'],
    user.group.timeZone,
    { rememberAs: 'chorelog.howOften', userId: user.id },
  )
  const stats = useFetch(`/stats?${period.query}`)
  useKeptScroll(!stats.loading)

  function content() {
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
      <AppHeader />
      <PageHeading heading={heading} back={state?.back ?? '/stats'}>
        How often
      </PageHeading>
      <PeriodPicker state={period} legend="Show stats for" />
      {content()}
    </main>
  )
}
