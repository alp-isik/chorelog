// The Points page, tab 2: the fridge at the top, the "Points" heading with a
// podium of the top 3 beside it, and one list of the people on a pinned note,
// with their points for the period in the heading under it, highest first. The
// page opens on the period that this person picked last on this phone, here or
// on the note on Chores. The days start in the household's time zone, so
// everyone sees the same totals.

import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import Podium from '../art/Podium'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import PeriodHeading from '../period/PeriodHeading'
import { periodText, usePeriod } from '../period/period'
import PointsList from '../points/PointsList'
import '../points/points-note.css'
import { FIRST_POINTS_PERIOD, POINTS_PERIOD } from '../points/pointsPeriod'
import { EMPTY_TEXTS } from '../points/words'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function PointsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Points')
  const period = usePeriod(user.group.timeZone, {
    rememberAs: POINTS_PERIOD,
    userId: user.id,
    start: FIRST_POINTS_PERIOD,
  })
  const points = useFetch(`/group/points?${period.query}`)

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (points.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    const { members } = points.data
    // The old data stays on screen while a new period loads, so the
    // texts follow the data, not the picked period.
    const top = members[0]?.points ?? 0

    return (
      <Reloading on={points.changing}>
        {top === 0 ? (
          <div className="mt-2">
            <p className="text-lg text-muted">{EMPTY_TEXTS[points.data.period]}</p>
            <Link to="/" className="button-outline mt-3 inline-block">
              Log a chore
            </Link>
          </div>
        ) : (
          periodText(points.data) && <p className="mt-2 text-muted">{periodText(points.data)}</p>
        )}
        <div className="points-note note-tall note-colors mt-5 px-4 pt-2 pb-3">
          <span aria-hidden="true" className="note-pins" />
          <PointsList members={members} userId={user.id} />
        </div>
      </Reloading>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="pages/points-fridge" className="mx-auto" />
        </div>
      </AppHeader>

      {/* The podium stands on the heading's baseline, so it adds little height. */}
      <div className="@container mt-4">
        <div className="flex items-baseline-last gap-20">
          <h1 ref={heading} tabIndex={-1} className="min-w-0 font-marker text-4xl font-bold">
            Points
          </h1>
          {/* While a new period loads, the podium shows the last one, like the list. */}
          <Podium members={points.data?.members ?? []} />
        </div>
      </div>

      <PeriodHeading state={period} label="Show points for" />

      {pointsContent()}
    </main>
  )
}
