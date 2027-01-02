// The save of a sheet that changes one thing of the home. It sends the rooms from when the sheet
// opened too (before), so the API refuses to undo what another admin changed since then, and a second
// try after a lost answer gives the same home. After such a refusal, the rooms load again, and the
// sheet goes on with those: only what the person changed in it stays.

import { useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'

// home: from useHome. Returns the home to show and to change, and what useSave returns.
export function useHomeSave(home) {
  const [opened] = useState({ floors: home.floors, rooms: home.rooms })
  const [isOutdated, setIsOutdated] = useState(false)
  const { save, ...rest } = useSave()
  const before = isOutdated ? { floors: home.floors, rooms: home.rooms } : opened

  // Returns true when it worked.
  function saveHome(body, failText) {
    return save(async () => {
      try {
        await apiRequest('/rooms', { method: 'PUT', body: { ...body, before } })
      } catch (failed) {
        if (failed.status === 409) {
          setIsOutdated(true)
          home.reload()
        }
        throw failed
      }
    }, failText)
  }

  return { home: before, saveHome, ...rest }
}
