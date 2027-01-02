// The page of one room, opened from Rooms: who did how much there in a period, and which chores,
// also those for the whole home. A tap on a chore opens its page (ChoreStatsPage). A removed room still
// has its page: a link to it can be older.

import { useLocation, useParams } from 'react-router'
import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import NotFound from '../messages/NotFound'
import NothingYet from '../messages/NothingYet'
import { isOver, usePeriod } from '../period/period'
import PeriodHeading from '../period/PeriodHeading'
import { nameWithPlace } from '../rooms/choreGroups'
import { nameOnFloor } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { chorePageFromRoom } from '../stats/chorePage'
import { SharesOfNames, SharesOfPeople } from '../stats/ChoreShares'
import { EMPTY_TEXTS } from '../stats/words'
import '../layout/page-columns.css'
import '../stats/stats-wide.css'

// The answer of GET /rooms/:id/stats in the shape that ChoreShares draws: the chores done in the
// room take the place of the names on the list of a chore. A chore with the name of another one in
// this list has its place too. home: what useHome returns.
function roomShares(stats, home) {
  const options = stats.tasks.map((task) => ({ ...task, label: nameWithPlace(task, home) }))
  return { ...stats, options }
}

export default function RoomStatsPage() {
  const { user } = useAuth()
  const home = useHome()
  const { id } = useParams()
  const { state } = useLocation()
  const period = usePeriod(user.group.timeZone)
  const stats = useFetch(`/rooms/${id}/stats?${period.query}`)
  useKeptScroll(!stats.loading && !home.isLoading)
  const roomName = stats.data?.room.name ?? state?.roomName ?? 'Room'
  const floorName = stats.data ? stats.data.room.floorName : state?.floorName
  const name = nameOnFloor({ name: roomName, floorName }, home)
  const heading = usePageTitle(name)
  const isRemoved = stats.data?.room.isActive === false
  // Without state: a link from elsewhere.
  const back = state?.back ?? '/history/rooms'

  // 404: the room is gone. 400: an address with no valid id (/history/rooms/abc).
  const isBadAddress = stats.error?.status === 400
  const isGone = isBadAddress || stats.error?.status === 404

  const shares = stats.data && roomShares(stats.data, home)
  const members = stats.data?.people.filter((person) => person.isMember)

  function people() {
    if (stats.error || stats.loading || home.isLoading || stats.data.times === 0) {
      return null
    }
    return (
      <Reloading on={stats.changing}>
        <SharesOfPeople stats={shares} members={members} userId={user.id} showsTimeToday />
      </Reloading>
    )
  }

  function chores() {
    if (stats.error) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    if (stats.loading || home.isLoading) {
      return <p className="text-muted">Loading…</p>
    }
    return (
      <Reloading on={stats.changing}>
        <section className="page-card">
          {stats.data.times === 0 ? (
            <>
              <CardHeading>What was done</CardHeading>
              <NothingYet
                text={EMPTY_TEXTS[stats.data.period]}
                canLog={!isRemoved && !isOver(stats.data.period)}
                className="mt-part"
              />
            </>
          ) : (
            <SharesOfNames
              isInCard
              stats={shares}
              members={members}
              userId={user.id}
              title="What was done"
              linkTo={(chore) => chorePageFromRoom(chore, id, period.query)}
            />
          )}
          {stats.data.room.inWholeHome && !isRemoved && (
            <p className="my-2 text-muted">Chores for the whole home count here too.</p>
          )}
        </section>
      </Reloading>
    )
  }

  return (
    <main className="@container page page-with-tabs">
      <AppHeader />
      <PageHeading heading={heading} back={back}>
        {/* The size has a limit, so "Downstairs" fits a small phone with large text. */}
        <span className="text-[min(1em,12vw)]">{name}</span>
      </PageHeading>
      {isGone ? (
        <NotFound
          text={isBadAddress ? 'This room was not found.' : stats.error.message}
          back={back}
        />
      ) : (
        <div className="page-columns">
          <div className="page-side">
            <section className="page-card">
              {isRemoved && (
                <p className="mt-near text-muted">This room is removed. Its logs stay.</p>
              )}
              {/* The period is the heading on screen, as on the page of a chore. */}
              <h2 className="sr-only">How often</h2>
              <PeriodHeading state={period} />
              {people()}
            </section>
          </div>
          <div className="page-main">{chores()}</div>
        </div>
      )}
    </main>
  )
}
