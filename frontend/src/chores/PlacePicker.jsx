// The row over the chores: All, then the places, each one a pick of what the list shows. It swipes
// sideways, and stays at the top of the screen while the list scrolls.
//
// In a home with floors, the words over it are All, each floor and the rest. A word shows all of its
// part in the list, and the row then holds only the places of that part. Under All, the row keeps every
// place and holds still. The rest of the rules: usePlacePick.jsx. On a wide window: RoomsAtSide.

import { useLayoutEffect, useRef } from 'react'
import SwipeRow from '../components/SwipeRow'
import { showPicked } from '../components/swipeSteps'
import { ALL } from './choreViews'

// ref: the whole row, which sticks. pick: from usePlacePick.
export default function PlacePicker({ ref, pick }) {
  const { parts, picked, onPick, hasWords, pickedPart, markedWord } = pick
  const row = useRef(null)
  const tappedRef = useRef(null)
  const words = hasWords ? [ALL, ...parts] : []
  const shownParts = pickedPart ? [pickedPart] : parts

  // Other places in the row: it starts at its left end, with the pick in sight, and does not slide.
  useLayoutEffect(() => {
    row.current.scrollTo({ left: 0, behavior: 'instant' })
    showPicked(row.current, 'instant')
  }, [markedWord])

  // A tap on a pill that is cut at the edge: the browser would slide the row to the radio that gets the
  // focus. The arrow keys click the radio itself, and that one still comes into sight.
  function holdStill(event, id) {
    if (event.target.tagName === 'INPUT') {
      return
    }
    event.preventDefault()
    event.currentTarget.control.focus({ preventScroll: true })
    tappedRef.current = id
    onPick(id === picked ? markedWord : id)
  }

  function pill(place) {
    const { id, name } = place
    return (
      <label
        key={id}
        className="place"
        onClick={(event) => hasWords && !pickedPart && holdStill(event, id)}
      >
        {pick.radio(place)}
        <span>{name}</span>
      </label>
    )
  }

  return (
    <div ref={ref} className="place-picker">
      {hasWords && (
        <div role="group" aria-label="Show a floor" className="place-words">
          {words.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              aria-current={id === markedWord}
              className="place-word"
            >
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
      <fieldset className="min-w-0">
        <legend className="sr-only">Show chores</legend>
        <SwipeRow row={row} picked={picked} tappedRef={tappedRef}>
          <div className="flex w-max pr-5 pl-[16px]">
            {!hasWords && pill(ALL)}
            {shownParts.map(({ id, places }) => (
              <div key={id} className="place-part">
                {places.map(pill)}
              </div>
            ))}
          </div>
        </SwipeRow>
      </fieldset>
    </div>
  )
}
