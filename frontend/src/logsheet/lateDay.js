// The day of your last late log, such as Thursday, while the app is open. The log sheet offers it as one
// more button, so four forgotten chores of one day need the date only once. A reload forgets it.

import { ownerOf } from '../api/lastAnswers'
import { dayBefore, dayKey, today } from '../time/time'
import { isLogDay } from './logInput'

let kept = { owner: null, day: null }

// completedAt: of a log that was saved. A log for today or yesterday changes nothing: those have
// their own buttons.
export function keepLateDay(user, completedAt) {
  const { timeZone } = user.group
  const day = dayKey(new Date(completedAt), timeZone)
  if (isLate(day, timeZone)) {
    kept = { owner: ownerOf(user), day }
  }
}

// The day like "2026-12-10", or null.
export function lateDayOf(user) {
  const isTheirs = kept.owner === ownerOf(user)
  return isTheirs && isLate(kept.day, user.group.timeZone) ? kept.day : null
}

function isLate(day, timeZone) {
  return isLogDay(day, timeZone) && day < dayBefore(today(timeZone))
}

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetLateDay() {
  kept = { owner: null, day: null }
}
