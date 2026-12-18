// The words of the message at the top after a log, an undo or a remove, and
// the day of a log in words.

import { earnedLabel } from './points'
import { dayHeading, dayKey } from './time'

// "Gym: Push" for a log with an option, else the chore's name.
function loggedName(completion) {
  if (completion.option) {
    return `${completion.task.name}: ${completion.option.label}`
  }
  return completion.task.name
}

// "today", "yesterday" or "Wednesday 16 December", in a sentence. key: a day
// like "2026-12-16".
export function dayInText(key, timeZone) {
  const day = dayHeading(key, timeZone)
  if (day === 'Today' || day === 'Yesterday') {
    return day.toLowerCase()
  }
  return day
}

// " for yesterday" or " for Wednesday 16 December". Nothing for today.
export function forDay(key, timeZone) {
  const day = dayInText(key, timeZone)
  return day === 'today' ? '' : ` for ${day}`
}

export function loggedText(completion, timeZone) {
  const day = dayKey(new Date(completion.completedAt), timeZone)
  const name = `${loggedName(completion)}${forDay(day, timeZone)}`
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
