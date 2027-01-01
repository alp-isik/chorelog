// The list of chores stands by room, so it waits for the rooms: else the rows move under a finger
// when they come. Only for a moment, as a chore can be logged without them.

import { useEffect, useState } from 'react'

const WAIT_MS = 500

// roomsLoading: they are on their way. restLoading: the list waits for something else too, so the
// time has not started. True while the list must wait for the rooms.
export function useWaitForRooms(roomsLoading, restLoading) {
  const [isOver, setIsOver] = useState(false)
  const isWaiting = roomsLoading && !isOver

  useEffect(() => {
    if (restLoading || !isWaiting) {
      return
    }
    const timer = setTimeout(() => setIsOver(true), WAIT_MS)
    return () => clearTimeout(timer)
  }, [restLoading, isWaiting])

  return isWaiting
}
