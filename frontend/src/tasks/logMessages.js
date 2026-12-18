// The words of the message at the top after a log or an undo.

import { earnedLabel } from './points'

// "Gym: Push" for a log with an option, else the chore's name.
function loggedName(completion) {
  if (completion.option) {
    return `${completion.task.name}: ${completion.option.label}`
  }
  return completion.task.name
}

export function loggedText(completion) {
  const name = loggedName(completion)
  const earned = earnedLabel(completion.pointsEarned)
  if (!earned) {
    return `Logged ${name}.`
  }
  return `Logged ${name}, ${earned}`
}

export function undoneText(completion) {
  return `Undid ${loggedName(completion)}.`
}
