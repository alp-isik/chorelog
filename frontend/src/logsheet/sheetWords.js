// The words of the log sheet: the line under its title, the closed fields and its last button.

import { earnedLabel, pointsFor, pointsText } from '../chores/chorePoints'

// "4 pts", "12 pts for 3" or "Just counted".
function worthText(points, quantity) {
  if (points === 0) {
    return 'Just counted'
  }
  const worth = pointsText(points)
  return quantity > 1 ? `${worth} for ${quantity}` : worth
}

// "4 pts. Pick one for yesterday." usualPoints: what the names here are worth before the
// priority, or null when they differ. dayText: see pickedDayText.
export function pickText(task, usualPoints, quantity, dayText) {
  const pick = `Pick one${dayText}.`
  if (usualPoints === null) {
    return pick
  }
  const worth = pointsFor(task, { points: usualPoints }, quantity)
  return `${worthText(worth, quantity)}. ${pick}`
}

export const DETAILS_NAME = 'How many, when, note'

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

// "Pasta" in a sentence: "pasta". "BBQ" stays.
function inSentence(label) {
  const rest = label.slice(1)
  return rest === rest.toLowerCase() ? label.toLowerCase() : label
}

// "Just pasta for yesterday, +4 pts". option: the name that the button logs, or null for a
// log without a name. isPicked: it is the name of a removed log ("Log Lasagne"), and not the
// open kind. onlyWay: there is nothing to pick. showPoints: no line says them.
export function buttonText(task, option, { isPicked, onlyWay, showPoints, quantity, dayText }) {
  let words = onlyWay ? 'Log it' : 'Just log it'
  if (isPicked) {
    words = `Log ${option.label}`
  } else if (option) {
    words = `Just ${inSentence(option.label)}`
  }
  const earned = showPoints ? earnedLabel(pointsFor(task, option, quantity)) : null
  return [`${words}${dayText}`, earned].filter(Boolean).join(', ')
}
