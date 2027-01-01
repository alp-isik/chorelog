// The first rooms of a home that has none, for admins, opened from edit mode on Chores. In a home with
// rooms they are changed on Chores, so this address opens edit mode there.

import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import PageArt from '../art/PageArt'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import { useShowsPoints } from '../points/pointsShown'
import SavedRooms from '../rooms/SavedRooms'
import { useHome } from '../rooms/useHome'
import '../layout/page-columns.css'

const CHORES = '/'
const EDITING = { editing: true }

export default function RoomSettingsPage() {
  const home = useHome()
  // Settled once, by the first rooms that are not old: the first save here must not count.
  const [hadRooms, setHadRooms] = useState(null)
  if (hadRooms === null && home.isKnown && !home.changing) {
    setHadRooms(home.rooms.length > 0)
  }

  if (hadRooms) {
    return <Navigate to={CHORES} replace state={EDITING} />
  }
  return <FirstRooms home={home} isReady={hadRooms !== null} />
}

function FirstRooms({ home, isReady }) {
  const heading = usePageTitle('Rooms')
  const showPoints = useShowsPoints()
  const { state } = useLocation()
  const navigate = useNavigate()

  function goBack() {
    if (state?.back) {
      navigate(-1)
    } else {
      navigate(CHORES, { replace: true, state: EDITING })
    }
  }

  const art = <PageArt name="pages/start-boxes" />

  return (
    <main className="page page-with-tabs">
      <AppHeader art={art} />
      <PageHeading heading={heading} back={CHORES} art={art}>
        Rooms
      </PageHeading>
      <div className="page-columns">
        <div className="page-main">
          <section className="page-card pb-[16px]">
            <CardHeading>Your rooms</CardHeading>
            <p className="mt-part text-muted">
              Tap the rooms you have. Then a chore can be for one room, and you see who did it.
              {showPoints && ' Chores such as Vacuum then give points for each room.'}
            </p>
            {isReady && <SavedRooms heading={heading} onSaved={goBack} />}
            {!isReady && home.error && <LoadFailed error={home.error} onRetry={home.reload} />}
            {!isReady && !home.error && <p className="mt-group text-muted">Loading rooms…</p>}
          </section>
        </div>
      </div>
    </main>
  )
}
