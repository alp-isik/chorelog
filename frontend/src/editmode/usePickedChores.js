// The picked chores of the list in edit mode, by their tick boxes: { list, pickedIds, togglePick,
// handlePickedSaved }. list: the ref for the element with the rows. What is picked is what shows: a chore
// that leaves the list on the screen, with another place, a search or the archive, loses its tick.

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

// chores: the chores of the API. onFocusLost moves the focus on. moveLostFocus does it only when nothing
// has the focus any more.
export function usePickedChores({ chores, onFocusLost, moveLostFocus }) {
  const [pickedIds, setPickedIds] = useState([])
  const list = useRef(null)
  const lastPickedRow = useRef(null)
  // The picked ones were changed, and the list does not show it yet.
  const isSaved = useRef(false)

  // The row with the focus can go away: to another room, or out of "No points".
  const handleChoresLoaded = useEffectEvent(() => {
    if (isSaved.current) {
      isSaved.current = false
      moveLostFocus()
    }
  })
  useEffect(() => {
    handleChoresLoaded()
  }, [chores])

  const dropHiddenPicks = useEffectEvent(() => {
    const shows = (id) => list.current.querySelector(`[data-pick="${id}"]`) !== null
    if (!pickedIds.every(shows)) {
      setPickedIds(pickedIds.filter(shows))
    }
  })
  useLayoutEffect(() => {
    dropHiddenPicks()
  })

  function togglePick(chore, row) {
    lastPickedRow.current = row
    setPickedIds((ids) =>
      ids.includes(chore.id) ? ids.filter((id) => id !== chore.id) : [...ids, chore.id],
    )
  }

  // The button that had the focus goes away with the last tick: it goes back to the list, near the last tap.
  function handlePickedSaved(saved) {
    isSaved.current = true
    flushSync(() =>
      setPickedIds((ids) => ids.filter((id) => !saved.some((chore) => chore.id === id))),
    )
    if (document.activeElement !== document.body) {
      return
    }
    if (lastPickedRow.current?.isConnected) {
      lastPickedRow.current.focus({ preventScroll: true })
    } else {
      onFocusLost()
    }
  }

  return { list, pickedIds, togglePick, handlePickedSaved }
}
