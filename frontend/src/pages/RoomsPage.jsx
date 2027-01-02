// The rooms of the home, opened from History: what was done in each one last, by floor. A home with
// one floor is one card with the name of the household. A tap on a room opens its page (RoomStatsPage).

import { useLocation } from 'react-router'
import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { usePageTitle } from '../browser/usePageTitle'
import { cardHeight, sidesOf } from '../layout/cardSides'
import CardHeading from '../components/CardHeading'
import Reloading from '../components/Reloading'
import { useHousehold } from '../household/useHousehold'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import RoomList from '../stats/RoomList'
import '../layout/room-cards.css'
import '../layout/page-columns.css'
import '../stats/stats-wide.css'

export default function RoomsPage() {
  const { user } = useAuth()
  const { state } = useLocation()
  const heading = usePageTitle('Rooms')
  const household = useHousehold()
  const stats = useFetch('/rooms/stats')
  const loads = [household, stats]
  const failed = loads.filter((load) => load.error)
  const changing = loads.some((load) => load.changing)
  const loading = household.loading || stats.loading
  useKeptScroll(!loading)

  function content() {
    if (failed.length > 0) {
      return (
        <LoadFailed
          error={failed[0].error}
          onRetry={() => failed.forEach((load) => load.reload())}
        />
      )
    }
    if (loading) {
      return <p className="mt-group text-muted">Loading…</p>
    }

    // The floors of the same answer: those that the app loaded before can be gone.
    const { floors, rooms, hasOlderLogs } = stats.data
    const { name, members } = household.data.household
    const livesAlone = members.length === 1
    if (rooms.length === 0) {
      return (
        <div className="page-columns">
          <div className="page-main">
            <p className="page-card py-3 text-lg text-muted">This home has no rooms.</p>
          </div>
        </div>
      )
    }
    const lists =
      floors.length === 0
        ? [{ id: null, name: null, rooms }]
        : floors.map((floor) => ({
            ...floor,
            rooms: rooms.filter((room) => room.floorId === floor.id),
          }))
    const sides = sidesOf(lists.map((floor) => cardHeight(floor.rooms.length)))
    // Else "Nothing logged yet." reads as if those logs were lost.
    const missesLogs = hasOlderLogs && rooms.some((room) => room.last === null)
    return (
      <div className="page-columns">
        <div className="page-main">
          {missesLogs && (
            <p className="page-card py-3 text-muted">Logs from before the rooms are not here.</p>
          )}
          <div className="room-cards">
            {lists.map((floor, index) => (
              <section key={floor.id} data-side={sides[index]} className="page-card room-card">
                <CardHeading>{floor.name ?? name}</CardHeading>
                <RoomList
                  rooms={floor.rooms}
                  floorName={floor.name}
                  user={user}
                  livesAlone={livesAlone}
                />
              </section>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <main className="page page-with-tabs">
      <AppHeader />
      <PageHeading heading={heading} back={state?.back ?? '/history'}>
        Rooms
      </PageHeading>
      <Reloading on={changing}>{content()}</Reloading>
    </main>
  )
}
