// The Points page, tab 2: the competition at home. The heading with a podium of the top 3,
// then everyone's points for the period in the heading under it, highest first, on a pinned
// note, each with their streak. A tap on a person opens their prizes and top chores. Under
// it your own streak and prizes, and who won the past months. Someone who is alone gets an
// invitation in place of the race.
//
// The page opens on the period that this person picked last on this phone, here or
// on the note on Chores. The days start in the household's time zone, so
// everyone sees the same totals.

import { useState } from 'react'
import { Link } from 'react-router'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import Podium from '../art/Podium'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import LoadFailed from '../messages/LoadFailed'
import { periodText, usePeriod } from '../period/period'
import PeriodHeading from '../period/PeriodHeading'
import '../points/points-note.css'
import InviteCard from '../points/InviteCard'
import PastWinners from '../points/PastWinners'
import PersonPointsSheet from '../points/PersonPointsSheet'
import PointsList from '../points/PointsList'
import { FIRST_POINTS_PERIOD, POINTS_PERIOD } from '../points/pointsPeriod'
import StreakAndPrizes from '../points/StreakAndPrizes'
import { EMPTY_TEXTS } from '../points/words'

export default function PointsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Points')
  const period = usePeriod(user.group.timeZone, {
    rememberAs: POINTS_PERIOD,
    userId: user.id,
    start: FIRST_POINTS_PERIOD,
  })
  const points = useFetch(`/group/points?${period.query}`)
  const streaks = useFetch('/group/streaks')
  const winners = useFetch('/group/winners')
  // The person whose sheet is open, or null.
  const [picked, setPicked] = useState(null)
  const members = points.data?.members ?? []
  const isAlone = members.length === 1
  // Alone, only the months that someone else won are a race.
  const othersWon = winners.data?.months.some((month) =>
    month.winners.some((winner) => winner.id !== user.id),
  )

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (points.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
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
          // All time needs no words. The line keeps its room, so the list does not jump.
          <p className="mt-2 text-muted">{periodText(points.data) || '\u00a0'}</p>
        )}
        <div className="points-note note-tall note-colors mt-5 px-4 pt-2 pb-3">
          <span aria-hidden="true" className="note-pins" />
          <PointsList
            members={members}
            streaks={streaks.data?.members}
            userId={user.id}
            onOpen={setPicked}
          />
        </div>
      </Reloading>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader art={<PageArt name="pages/points-trophies" />} />

      {/* The podium stands on the heading's baseline, so it adds little height. */}
      <div className="@container mt-4">
        <div className="flex items-baseline-last gap-20">
          <h1 ref={heading} tabIndex={-1} className="min-w-0 font-marker text-4xl font-bold">
            Points
          </h1>
          {/* While a new period loads, the podium shows the last one, like the list. When it
              does not load, nobody: they are the winners of another period. */}
          <Podium members={isAlone || points.error ? [] : members} />
        </div>
      </div>

      <PeriodHeading state={period} label="Show points for" />

      {pointsContent()}
      {isAlone && <InviteCard />}
      {/* They wait for the list, so it does not push them down. */}
      {!points.loading && (
        <>
          <section className="card mt-4">
            {streaks.error ? (
              <LoadFailed
                title="Your streak did not load."
                error={streaks.error}
                onRetry={streaks.reload}
              />
            ) : (
              <StreakAndPrizes
                streak={streaks.data?.members.find((member) => member.id === user.id)}
                title="Your streak"
                Heading="h2"
                PrizesHeading="h3"
              />
            )}
          </section>
          {(!isAlone || othersWon) && <PastWinners winners={winners} members={members} />}
        </>
      )}

      {picked && (
        <PersonPointsSheet
          person={picked}
          streaks={streaks}
          query={period.query}
          onClose={() => setPicked(null)}
        />
      )}
    </main>
  )
}
