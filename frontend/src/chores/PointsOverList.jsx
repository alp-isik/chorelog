// The points on the Chores page: over the list on a phone, and on the board at the right of a wide window.

import Reloading from '../components/Reloading'
import LoadFailed from '../messages/LoadFailed'
import PointsBar from '../points/PointsBar'
import { useShowsPoints } from '../points/pointsShown'

// overList: from useOverList. userId: the person who looks. showTip, isTall: see PointsBar. Shows nothing
// while it loads, and in a household that hides the points.
export default function PointsOverList({ overList, userId, showTip, isTall }) {
  const showPoints = useShowsPoints()
  const { points, period, setPeriod, winnerText, loading } = overList
  if (points.error) {
    return <LoadFailed error={points.error} onRetry={points.reload} />
  }
  if (loading || !showPoints) {
    return null
  }
  return (
    <div className={isTall ? undefined : 'mt-part'}>
      <Reloading on={points.changing}>
        <PointsBar
          members={points.data.members}
          userId={userId}
          period={period}
          onPeriodChange={setPeriod}
          winnerText={winnerText}
          showTip={showTip}
          isTall={isTall}
        />
      </Reloading>
    </div>
  )
}
