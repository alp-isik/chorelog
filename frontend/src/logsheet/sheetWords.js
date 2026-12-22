// The words of the log sheet: the line under its title and its last button.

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

// "Pasta" in a sentence: "pasta". "BBQ" stays.
function inSentence(label) {
  const rest = label.slice(1)
  return rest === rest.toLowerCase() ? label.toLowerCase() : label
}

// "Just pasta for yesterday, +4 pts". option: the kind that the button logs, or null for a
// log without a name. onlyWay: there is nothing to pick. showPoints: no line says them.
export function buttonText(task, option, { onlyWay, showPoints, quantity, dayText }) {
  let words = onlyWay ? 'Log it' : 'Just log it'
  if (option) {
    words = `Just ${inSentence(option.label)}`
  }
  const earned = showPoints ? earnedLabel(pointsFor(task, option, quantity)) : null
  return [`${words}${dayText}`, earned].filter(Boolean).join(', ')
}
