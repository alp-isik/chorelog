// The rooms at the side of a wide window: the same picks as the row over the list on a phone
// (PlacePicker), one under the other. "All rooms", then each floor with its rooms, and the rest.
//
// The pick has a blue edge. The word that it was picked under, All rooms or its floor, has a soft one: a
// second click on the room goes back to all of that word.

import { useEffect, useId, useRef } from 'react'
import PageArt from '../art/PageArt'
import { entryFor } from '../categories/categoryLibrary'
import { groupsOfHome } from '../rooms/choreGroups'
import { pickedPlace } from '../rooms/roomViews'
import './board.css'
import { ALL } from './choreViews'

// The picture that the heading of a place has in the list, or null. A sleeping cat for the chores that
// nobody did in a while.
function pictureOf({ id, name }, groups, home) {
  if (id === 'stale') {
    return 'cats/sleep-night'
  }
  const place = pickedPlace(id, home) ?? groups.find((group) => group.id === id)
  return place ? (entryFor(place.artName ?? name, place.picture)?.picture ?? null) : null
}

// ref: gets the element of the whole part. pick: from usePlacePick. chores: all chores, for their categories.
export default function RoomsAtSide({ ref, pick, chores, home }) {
  const legendId = useId()
  const pickedRow = useRef(null)
  const groups = groupsOfHome(chores, home)
  const { hasWords, parts, markedWord, picked, onPick, radio } = pick

  // The side scrolls by itself: after Back, and after a pick in a search, the pick can be out of sight.
  useEffect(() => {
    pickedRow.current?.scrollIntoView({ block: 'nearest' })
  }, [picked])

  const allName = home.rooms.length > 0 ? 'All rooms' : 'All chores'

  function word(id, name, className = '') {
    return (
      <button
        ref={id === picked ? pickedRow : undefined}
        type="button"
        onClick={() => onPick(id)}
        aria-current={id === markedWord}
        data-picked={id === picked}
        className={`side-place ${className}`}
      >
        {name}
      </button>
    )
  }

  function place(one) {
    const picture = pictureOf(one, groups, home)
    return (
      <label
        key={one.id}
        ref={one.id === picked ? pickedRow : undefined}
        className="side-place"
        data-picked={one.id === picked}
      >
        {radio(one)}
        <span className="side-art">{picture && <PageArt name={picture} />}</span>
        <span className="min-w-0 break-words">{one.name}</span>
      </label>
    )
  }

  const allWords = (
    <>
      <span className="side-art">
        <PageArt name="logo/header" />
      </span>
      {allName}
    </>
  )

  return (
    <div ref={ref} role="group" aria-labelledby={legendId} className="rooms-at-side">
      <span id={legendId} className="sr-only">
        Show chores
      </span>
      {hasWords ? (
        word(ALL.id, allWords)
      ) : (
        <label className="side-place" data-picked={ALL.id === picked}>
          {radio({ ...ALL, name: allName })}
          {allWords}
        </label>
      )}
      {parts.map((part) => (
        <div key={part.id} className="side-part">
          {part.name !== null && word(part.id, part.name, 'side-floor')}
          {part.places.map(place)}
        </div>
      ))}
    </div>
  )
}
