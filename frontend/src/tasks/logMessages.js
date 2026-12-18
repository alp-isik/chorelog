// The words of the message at the top after a log, an undo or a remove.

import { earnedLabel } from './points'
import { dayHeading, dayKey } from './time'

// "Gym: Push" for a log with an option, else the chore's name.
function loggedName(completion) {
  if (completion.option) {
    return `${completion.task.name}: ${completion.option.label}`
  }
  return completion.task.name
}

// " for yesterday" or " for Wednesday 16 December". Nothing for today.
function forDay(completion, timeZone) {
  const day = dayHeading(dayKey(new Date(completion.completedAt), timeZone), timeZone)
  if (day === 'Today') {
    return ''
  }
  if (day === 'Yesterday') {
    return ' for yesterday'
  }
  return ` for ${day}`
}

export function loggedText(completion, timeZone) {
  const name = `${loggedName(completion)}${forDay(completion, timeZone)}`
  const earned = earnedLabel(completion.pointsEarned)
  if (!earned) {
    return `Logged ${name}.`
  }
  return `Logged ${name}, ${earned}`
}

export function removedText(completion) {
  return `Removed: ${loggedName(completion)}`
}

export function undoneText(completion) {
  return `Undo: ${loggedName(completion)}`
}
