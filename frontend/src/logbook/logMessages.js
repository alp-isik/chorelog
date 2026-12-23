// The words of the message at the top after a log, an undo or a remove, and
// the day of a log in words.

import { earnedLabel } from '../chores/chorePoints'
import { dayHeading, dayKey, hasRealTime, makeTimeFormat } from '../time/time'

// "Gym: Push" for a log with an option, else the chore's name.
export function loggedName(completion) {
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

// "Maya did it too, at 18:20.", "You did it yesterday too." or "Maya did it that
// day too.": another log of the chore on the day of this one.
function sameDayText({ user, completedAt }, userId, timeZone) {
  const doneAt = new Date(completedAt)
  const name = user.id === userId ? 'You' : user.username
  const day = dayInText(dayKey(doneAt, timeZone), timeZone)
  if (day === 'today' && hasRealTime(doneAt, timeZone)) {
    return `${name} did it too, at ${makeTimeFormat(undefined, timeZone).format(doneAt)}.`
  }
  if (day === 'today' || day === 'yesterday') {
    return `${name} did it ${day} too.`
  }
  return `${name} did it that day too.`
}

// completion and sameDay: the API's answer to a log. isFirstTry: not what the person sent now,
// but the try before it (chores/notLogged.js). user: the person who logged it.
export function loggedText({ completion, sameDay, isFirstTry }, user) {
  const { timeZone } = user.group
  const day = dayKey(new Date(completion.completedAt), timeZone)
  const name = `${loggedName(completion)}${forDay(day, timeZone)}`
  if (isFirstTry) {
    return `Your first try was logged after all: ${completion.quantity}× ${name}. Not right? Take it back and log it again.`
  }
  const earned = earnedLabel(completion.pointsEarned)
  const logged = earned ? `Logged ${name}, ${earned}` : `Logged ${name}`
  if (!sameDay) {
    return earned ? logged : `${logged}.`
  }
  return `${logged}. ${sameDayText(sameDay, user.id, timeZone)}`
}

// "Removed Dishes, -6 pts", after Undo and after Remove.
export function removedText(completion) {
  const earned = earnedLabel(completion.pointsEarned)
  if (!earned) {
    return `Removed ${loggedName(completion)}.`
  }
  return `Removed ${loggedName(completion)}, ${earned.replace('+', '-')}`
}
