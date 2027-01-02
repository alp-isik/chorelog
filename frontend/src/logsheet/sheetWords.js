// The words of the log sheet: the line under its title, the closed fields and its last button.

import { earnedLabel, pointsFor, pointsText } from '../chores/chorePoints'
import { inSentence } from '../rooms/placeText'

// "4 pts", "12 pts for 3" or "Just counted".
function worthText(points, quantity) {
  if (points === 0) {
    return 'Just counted'
  }
  const worth = pointsText(points)
  return quantity > 1 ? `${worth} for ${quantity}` : worth
}

// "4 pts." for the kind that is logged. points: what the log gives.
export function loggedWorth(points, quantity) {
  return `${worthText(points, quantity)}.`
}

// Under the title with the pencil on. list: what useNameList returns.
export function editText({ hasKinds, kind }) {
  return hasKinds && !kind
    ? 'Open a kind to change its dishes.'
    : 'Tap one to change it. Dashed: tap to add.'
}

// "Which pasta?" over the dishes of a kind. "Other" is no name of a dish.
export function whichText(kind, isOther) {
  return isOther ? 'Which one?' : `Which ${inSentence(kind.label)}?`
}

// "4 pts. Pick one for yesterday." usualPoints: what the names here are worth before the
// priority, or null when they differ. dayText: see pickedDayText. roomCount: see pointsFor.
export function pickText(chore, usualPoints, quantity, dayText, roomCount) {
  const pick = `Pick one${dayText}.`
  if (usualPoints === null) {
    return pick
  }
  const worth = pointsFor(chore, { points: usualPoints }, quantity, roomCount)
  return `${worthText(worth, quantity)}. ${pick}`
}

export const DETAILS_NAME = 'Another day, amount or note'

// What the closed fields hold: "For yesterday", or "2×, for yesterday, with a note". Their
// names when nothing in them changed.
export function detailsText({ quantity, note }, dayText) {
  const parts = [quantity > 1 && `${quantity}×`, dayText.trim(), note.trim() && 'with a note']
  const words = parts.filter(Boolean).join(', ')
  if (!words) {
    return DETAILS_NAME
  }
  return words[0].toUpperCase() + words.slice(1)
}

// "Just pasta for yesterday, +4 pts". option: the name that the button logs, or null for a
// log without a name. isPicked: it is the name of a removed log ("Log Lasagne"), and not the
// open kind. onlyWay: there is nothing to pick. showPoints: no line says them. roomName: the room
// of a removed log ("Log upstairs"), or nothing.
export function buttonText(
  chore,
  option,
  { isPicked, onlyWay, showPoints, quantity, roomCount, roomName, dayText },
) {
  let words = onlyWay ? 'Log it' : 'Just log it'
  if (isPicked) {
    words = `Log ${option.label}`
  } else if (option) {
    words = `Just ${inSentence(option.label)}`
  } else if (roomName) {
    words = `Log ${inSentence(roomName)}`
  }
  const earned = showPoints ? earnedLabel(pointsFor(chore, option, quantity, roomCount)) : null
  return [`${words}${dayText}`, earned].filter(Boolean).join(', ')
}
