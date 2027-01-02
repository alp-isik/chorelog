// The places to pick from on the Chores page: a row over the list on a phone (PlacePicker), and at the side
// on a wide window (RoomsAtSide).

import Side from '../layout/Side'
import PlacePicker from './PlacePicker'
import RoomsAtSide from './RoomsAtSide'

// choreView: from useChoreView, with the pick and the refs of both. tasks: the chores of the API.
export default function PlaceChoices({ choreView, tasks, home, isWide }) {
  const { pick, placeRow, sideRooms } = choreView
  if (!isWide) {
    return <PlacePicker ref={placeRow} pick={pick} />
  }
  return (
    <>
      <div ref={placeRow} className="list-edge" />
      <Side>
        <RoomsAtSide ref={sideRooms} pick={pick} tasks={tasks} home={home} />
      </Side>
    </>
  )
}
