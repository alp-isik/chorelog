// When the household of a trial is deleted, in words. It has a day, so that is today or tomorrow.

import { dayKey, makeTimeFormat } from '../time/time'

// "tomorrow at 15:20", in the household's time zone, like every other time in the app. todayKey:
// from useToday.
export function trialEndText({ trialEndsAt, timeZone }, todayKey) {
  const end = new Date(trialEndsAt)
  const day = dayKey(end, timeZone) === todayKey ? 'today' : 'tomorrow'
  return `${day} at ${makeTimeFormat(undefined, timeZone).format(end)}`
}
