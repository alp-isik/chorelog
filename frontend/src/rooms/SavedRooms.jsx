// The rooms that the household has now, in the form to change them: for the first rooms
// (RoomSettingsPage), and after a trial was kept.

import { useRef } from 'react'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'
import { useIsGone } from '../browser/useIsGone'
import { pointsFor, pointsText } from '../chores/chorePoints'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import { useShowsPoints } from '../points/pointsShown'
import { wholeHome } from './roomsOfChore'
import RoomsForm from './RoomsForm'
import { useHome } from './useHome'

// "Vacuum is 5 pts now, 1 for each room.", or null: after the first rooms, a chore of the whole home
// counts each of them, and its number on Chores is another one than before.
function newPointsText(chores, home) {
  const count = wholeHome(home).length
  const changed = chores.find(
    (chore) =>
      chore.roomScope === 'home' &&
      !chore.hasOptions &&
      count > 0 &&
      pointsFor(chore, null, 1, count) !== pointsFor(chore, null),
  )
  if (!changed) {
    return null
  }
  const each = count > 1 ? `, ${pointsFor(changed, null, 1, 1)} for each room` : ''
  return `${changed.name} is ${pointsText(pointsFor(changed, null, 1, count))} now${each}.`
}

async function readNewPoints(home) {
  try {
    const { chores } = await apiRequest('/chores')
    return newPointsText(chores, home)
  } catch {
    // The rooms are saved: that is what the message must say.
    return null
  }
}

// heading: the ref of the h1 (usePageTitle). onSaved runs after a save, not when the person went to
// another page. savesOnLeave, children: see RoomsForm.
export default function SavedRooms({ heading, onSaved, savesOnLeave, children }) {
  const { showBriefly, showProblem } = useMessages()
  const isGone = useIsGone()
  const home = useHome()
  const showPoints = useShowsPoints()
  // The message about it stays until the next save.
  const toldOutdated = useRef(false)
  // Another answer would change the rooms under the finger.
  const rooms = useFetch('/rooms', { refreshOnReturn: false })

  // Also after a save on the way to another page: then the person is not here any more.
  async function handleSaved(saved) {
    home.reloadOld()
    if (toldOutdated.current) {
      showProblem(null)
    }
    if (!isGone.current) {
      onSaved()
    }
    const isFirst = rooms.data.rooms.length === 0
    const news = isFirst && showPoints ? await readNewPoints(saved) : null
    showBriefly(['Saved your rooms.', news].filter(Boolean).join(' '))
  }

  // The fresh rooms take the place of the ones on the screen, so the words stand at the top.
  function handleOutdated(text) {
    home.reloadOld()
    if (isGone.current) {
      return
    }
    toldOutdated.current = true
    showProblem(text)
    heading.current.focus()
    rooms.reload()
  }

  if (rooms.error) {
    return (
      <>
        <LoadFailed error={rooms.error} onRetry={rooms.reload} />
        {children}
      </>
    )
  }
  // Not the rooms from before a save: the new ones would start the form again.
  if (!rooms.data || rooms.loading || rooms.changing) {
    return <p className="mt-group text-muted">Loading rooms…</p>
  }
  return (
    <RoomsForm
      // Other rooms start the form again.
      key={JSON.stringify(rooms.data)}
      saved={rooms.data}
      savesOnLeave={savesOnLeave}
      onSaved={handleSaved}
      onOutdated={handleOutdated}
    >
      {children}
    </RoomsForm>
  )
}
