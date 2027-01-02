// Which chores show on the Chores page: the picked view (choreViews.js), the row of places to pick it
// from, and where the list stands after a pick.

import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { useArchivedHere } from '../editmode/useArchivedHere'
import { useKeptState } from '../browser/keptPlace'
import { useShowsPoints } from '../points/pointsShown'
import { pickedPlace } from '../rooms/roomViews'
import { editPlaces, isFilter, isInView, isWholePart, placeParts, viewOf } from './choreViews'
import { usePlacePick } from './usePlacePick'

// chores: the chores of the API, or undefined while they load. canPick: the row of places shows. search:
// from useChoreSearch. isWide: the places stand at the side.
//
// Returns:
// - view: the id of what shows. pick: for the row of places, from usePlacePick.
// - archivedHere: from useArchivedHere.
// - placeRow, sideRooms: the refs of the row, and of the places at the side.
// - goToPlace(id): picks a place, and moves the focus there.
// - showNew(chore): goes to all chores when a new one does not show in this view.
// - forgetEditViews(): call it when edit mode goes on or off.
export function useChoreView({ chores, home, isEditing, canPick, search, isWide }) {
  const showPoints = useShowsPoints()
  // Back keeps it, but a tap on the tab starts with all: a forgotten pick would hide chores.
  const [keptView, setKeptView] = useKeptState('view', 'all')
  // The picked place was picked while All was on, so All stays marked over it.
  const [isUnderAll, setIsUnderAll] = useKeptState('isUnderAll', false)
  // What the list goes under when it scrolls: the row of places, or on a wide window a line at its start.
  const placeRow = useRef(null)
  const sideRooms = useRef(null)
  // How far all chores were scrolled when a place was picked, or null.
  const allScrollY = useRef(null)
  const archivedHere = useArchivedHere(chores ?? [], isEditing ? keptView : 'all')
  const parts = placesInRow()
  // A search looks in all chores.
  const isAnyPlace = search.isOpen && !(isEditing && isFilter(keptView))
  const view = isAnyPlace ? 'all' : viewOf(keptView, parts)
  const pick = usePlacePick({ parts, picked: view, isUnderAll, onPick: pickView })

  function placesInRow() {
    if (!canPick) {
      return []
    }
    return isEditing
      ? placeParts(archivedHere.shownChores, home, editPlaces(showPoints))
      : placeParts(chores, home)
  }

  // A search looks in all chores, so a pick closes it, but not a filter of edit mode, which it looks
  // in. A place starts right under the row, and All goes on where it was. A place leaves All on, also one
  // that a search found. On a wide window the top row shows too: nothing sticks over the list.
  function pickView(id) {
    const { top } = placeRow.current.parentElement.getBoundingClientRect()
    const stuckTop = parseFloat(getComputedStyle(placeRow.current).top) || 0
    const listStart = isWide
      ? 0
      : Math.min(window.scrollY, Math.ceil(window.scrollY + top - stuckTop))
    if (view === 'all' && !search.isOpen) {
      allScrollY.current = window.scrollY
    }
    const keepsSearch = isEditing && (id === 'all' || isFilter(id))
    flushSync(() => {
      if (search.isOpen && !keepsSearch) {
        search.toggle()
      }
      setKeptView(id)
      setIsUnderAll((isUnderAll || view === 'all') && !isWholePart(id, parts))
    })
    const scrollY = id === 'all' ? (allScrollY.current ?? listStart) : listStart
    window.scrollTo({ top: scrollY, behavior: 'instant' })
  }

  // The tapped button goes away with the list that it was in: the focus goes to that place in the row.
  function goToPlace(id) {
    pickView(id)
    const places = isWide ? sideRooms : placeRow
    places.current.querySelector(':checked').focus({ preventScroll: true })
  }

  function showNew(chore) {
    // In edit mode, a room has no row for a chore of the whole home.
    const hasNoRow = isEditing && chore.roomScope === 'home' && pickedPlace(view, home) !== null
    if (hasNoRow || !isInView(chore, view, home)) {
      setKeptView('all')
    }
  }

  // "Archived" and "No points" are only in edit mode.
  function forgetEditViews() {
    archivedHere.forget()
    setKeptView(chores ? viewOf(keptView, placeParts(chores, home)) : keptView)
  }

  return { view, pick, archivedHere, placeRow, sideRooms, goToPlace, showNew, forgetEditViews }
}
