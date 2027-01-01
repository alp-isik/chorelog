// The picks of the Chores page, for the row over the list on a phone (PlacePicker) and the rooms at the
// side of a wide window (RoomsAtSide). One pick is on at a time, and the word that it was picked under
// stays marked. A second tap on a picked place shows all of that word again.

import { useId } from 'react'
import { ALL, partOfView } from './choreViews'

// parts: from placeParts. picked: an id. isUnderAll: the picked place stands under All, not under its
// floor. onPick gets the id of the new one.
//
// Returns the same, and:
// - hasWords: a home with floors has a word over each part.
// - pickedPart: the part of the marked word, or undefined for All. markedWord: its id.
// - radio(place): the hidden radio button of a place, for in its label.
export function usePlacePick({ parts, picked, isUnderAll, onPick }) {
  const radioName = useId()
  const hasWords = parts.some(({ name }) => name !== null)
  const pickedPart = hasWords && !isUnderAll ? partOfView(picked, parts) : undefined
  const markedWord = pickedPart?.id ?? ALL.id

  function radio({ id, fullName }) {
    return (
      <input
        type="radio"
        name={radioName}
        checked={id === picked}
        onChange={() => onPick(id)}
        // A radio that is on already gives no change, only a click.
        onClick={() => id === picked && onPick(markedWord)}
        // Chrome gives no click either for Space on it.
        onKeyUp={(event) => {
          if (event.key === ' ' && id === picked) {
            event.preventDefault()
            onPick(markedWord)
          }
        }}
        aria-label={fullName}
        className="sr-only"
      />
    )
  }

  return { parts, picked, onPick, hasWords, pickedPart, markedWord, radio }
}
