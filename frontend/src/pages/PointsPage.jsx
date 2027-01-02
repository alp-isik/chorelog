// The Points page, tab 2: the competition at home. A pinned note has the period to pick with a podium
// of the top 3, and under it everyone's points, highest first, each with their streak. A tap on a
// person opens their prizes and top chores. Then your own streak and prizes, and who won the past
// months: on a wide window the streak is at the right, and the winners under the race. Someone who
// is alone gets an invitation too.
//
// The page opens on the period that this person picked last on this phone, here or
// on the note on Chores. The days start in the household's time zone, so
// everyone sees the same totals.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import Podium from '../art/Podium'
import { useAuth } from '../auth/useAuth'
import { useIsWide } from '../browser/useIsWide'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import HeadingArt from '../layout/HeadingArt'
import LoadFailed from '../messages/LoadFailed'
import NothingYet from '../messages/NothingYet'
import { isOver, periodText, usePeriod } from '../period/period'
import { PeriodSelect } from '../period/PeriodHeading'
import RangeFields from '../period/RangeFields'
import '../points/points-note.css'
import InviteCard from '../points/InviteCard'
import PastWinners from '../points/PastWinners'
import PersonPointsSheet from '../points/PersonPointsSheet'
import PointsList from '../points/PointsList'
import { FIRST_POINTS_PERIOD, POINTS_PERIOD } from '../points/pointsPeriod'
import StreakAndPrizes from '../points/StreakAndPrizes'
import { EMPTY_TEXTS } from '../points/words'
import '../layout/page-columns.css'

export default function PointsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Points')
  const isWide = useIsWide()
  const period = usePeriod(user.household.timeZone, {
    rememberAs: POINTS_PERIOD,
    userId: user.id,
    start: FIRST_POINTS_PERIOD,
  })
  const points = useFetch(`/household/points?${period.query}`)
  const streaks = useFetch('/household/streaks')
  const winners = useFetch('/household/winners')
  // The errors from before the last reload of the page. Until its answer, their parts say
  // "Loading…".
  const [oldErrors, setOldErrors] = useState([])
  useOpenTabTap(reloadAll)
  // The person whose sheet is open, or null.
  const [picked, setPicked] = useState(null)
  const members = points.data?.members ?? []
  const isAlone = members.length === 1
  // Alone, only the months that someone else won are a race.
  const othersWon = winners.data?.months.some((month) =>
    month.winners.some((winner) => winner.id !== user.id),
  )

  // The old data stays on screen while a new period loads, so the texts follow the data, not the
  // picked period.
  const daysText = points.data && !points.error && periodText(points.data)

  function reloadAll() {
    setOldErrors([streaks.error, winners.error])
    points.reload()
    streaks.reload()
    winners.reload()
  }

  function duringReload(part) {
    if (part.error && oldErrors.includes(part.error)) {
      return { ...part, error: null, loading: true }
    }
    return part
  }

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={reloadAll} />
    }
    if (points.loading) {
      return <p className="mt-part text-muted">Loading…</p>
    }
    return (
      <Reloading on={points.changing}>
        {(members[0]?.points ?? 0) === 0 && (
          <NothingYet
            text={EMPTY_TEXTS[points.data.period]}
            canLog={!isOver(points.data.period)}
            className="mt-near"
          />
        )}
        <div className="mt-1 border-t-2 border-ink/15">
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

  // The points failed: their error speaks for the parts under them that failed too. The others show
  // when both have an answer, so none comes and goes. All of them wait for the list, so it does not
  // push them down.
  const restIsReady = !points.loading && !(points.error && (streaks.loading || winners.loading))
  const showStreak = restIsReady && !(points.error && streaks.error)
  const showWinners = restIsReady && !(points.error && winners.error) && (!isAlone || othersWon)

  const pastWinners = showWinners && (
    <Reloading on={streaks.changing || winners.changing}>
      <PastWinners winners={duringReload(winners)} members={members} />
    </Reloading>
  )

  const art = <PageArt name="pages/points-trophies" />

  return (
    <main className="page page-with-tabs">
      <AppHeader art={art} />
      <div className="heading-row gap-3">
        <h1 ref={heading} tabIndex={-1} className="page-title">
          Points
        </h1>
        <HeadingArt>{art}</HeadingArt>
      </div>

      <div className="page-columns">
        <div className="page-main">
          <div className="points-note note-tall note-colors px-4 pt-2 pb-3 wide:px-5">
            <span aria-hidden="true" className="note-pins" />
            {/* The words always have the room of the longest line, "Pick dates", so the podium keeps
                one size: smaller on a small phone. */}
            <div className="@container">
              <div className="flex items-end gap-1">
                <div className="min-w-[min(10.5rem,100%)] flex-1">
                  <PeriodSelect state={period} label="Show points for" />
                  {/* All time needs no words. The line keeps its room, so the list does not jump. */}
                  <p className="text-muted">{daysText || '\u00a0'}</p>
                </div>
                {/* While a new period loads, the podium shows the last one, like the list. When it
                    does not load, nobody: they are the winners of another period. */}
                <Podium members={isAlone || points.error ? [] : members} />
              </div>
              <RangeFields state={period} />
            </div>
            {pointsContent()}
          </div>
          {isWide && pastWinners}
        </div>
        <div className="page-side">
          {isAlone && <InviteCard />}
          {showStreak && (
            <Reloading on={streaks.changing || winners.changing}>
              <YourStreak streaks={duringReload(streaks)} userId={user.id} />
            </Reloading>
          )}
          {!isWide && pastWinners}
        </div>
      </div>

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

// streaks: the loaded /household/streaks (useFetch).
function YourStreak({ streaks, userId }) {
  return (
    <section className="page-card pb-3">
      {streaks.error ? (
        <>
          <CardHeading>Your streak</CardHeading>
          <LoadFailed error={streaks.error} onRetry={streaks.reload} />
        </>
      ) : (
        <StreakAndPrizes
          streak={streaks.data?.members.find((member) => member.id === userId)}
          title="Your streak"
          isInCard
        />
      )}
    </section>
  )
}
