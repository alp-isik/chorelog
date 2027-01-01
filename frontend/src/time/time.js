// Days and times, also in words. A day is a day in the household's time
// zone, so everyone in it reads the same, also when one of them travels.

const formats = new Map()

// Makes each format once: that takes longer than to use it, and a list of logs needs a few for
// each row.
function formatFor(locale, options) {
  const key = JSON.stringify([locale, options])
  if (!formats.has(key)) {
    formats.set(key, new Intl.DateTimeFormat(locale, options))
  }
  return formats.get(key)
}

// The time of a log in the style of the device's language. A 24-hour language gets a 2-digit
// hour ("02:22"), a 12-hour one a plain hour ("2:22 AM"): '2-digit' there would give "02:22 AM".
export function makeTimeFormat(locale, timeZone) {
  const uses12Hours = formatFor(locale, { hour: 'numeric' }).resolvedOptions().hour12
  const hour = uses12Hours ? 'numeric' : '2-digit'
  return formatFor(locale, { hour, minute: '2-digit', timeZone })
}

// Dates in words ("Monday 7 December"). The app speaks English, so its days and months are in
// English too, also on a phone in another language. An English phone keeps its own order
// ("Monday, December 7").
export function dateInWords(date, options) {
  const locale = navigator.language.startsWith('en') ? navigator.language : 'en-GB'
  return formatFor(locale, options).format(date)
}

// "2026-12-08": the calendar day a moment falls on in a time zone.
export function dayKey(date, timeZone) {
  return formatFor('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function today(timeZone) {
  return dayKey(new Date(), timeZone)
}

// Noon UTC on a day like "2026-12-08", to count with days and to name them.
// No clock change can move it to another day.
export function noonOf(key) {
  return new Date(`${key}T12:00:00Z`)
}

// Some days before a day, on the calendar. Not "24 hours earlier": a day with a
// clock change has 23 or 25 hours.
export function daysBefore(key, days) {
  const date = noonOf(key)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

export function dayBefore(key) {
  return daysBefore(key, 1)
}

// 12:00 in a time zone on a day like "2026-12-08": the time of a log for an
// earlier day, where only the day is known.
export function noonIn(key, timeZone) {
  const noonUtc = noonOf(key)
  // What the clocks of the zone show at noon UTC, read as if it were UTC.
  const clock = formatFor('sv-SE', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone,
  }).format(noonUtc)
  const offset = new Date(`${clock.replace(' ', 'T')}Z`) - noonUtc
  return new Date(noonUtc - offset)
}

// Noon sharp is the time of a log for an earlier day (noonIn): no real time.
export function hasRealTime(date, timeZone) {
  return date.getTime() !== noonIn(dayKey(date, timeZone), timeZone).getTime()
}

// The year option of dateInWords: a day shows its year only when it is not the year of todayKey.
export function yearIfOther(key, todayKey) {
  return key.slice(0, 4) === todayKey.slice(0, 4) ? undefined : 'numeric'
}

// "Friday 4 December" for "2026-12-04", with the year when it is another one.
export function dayName(key, todayKey) {
  return dateInWords(noonOf(key), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: yearIfOther(key, todayKey),
    timeZone: 'UTC',
  })
}

// "Thu 10 Dec" for "2026-12-10", short enough for a button.
export function shortDayName(key) {
  return dateInWords(noonOf(key), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

// "Today", "Yesterday" or the name of the day, as a heading over its logs.
export function dayHeading(key, timeZone, now = new Date()) {
  const todayKey = dayKey(now, timeZone)
  if (key === todayKey) {
    return 'Today'
  }
  if (key === dayBefore(todayKey)) {
    return 'Yesterday'
  }
  return dayName(key, todayKey)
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

// "today", "yesterday" or "12 days ago", by the days on the calendar.
export function daysAgoText(isoText, timeZone, now = new Date()) {
  const day = noonOf(dayKey(new Date(isoText), timeZone))
  const currentDay = noonOf(dayKey(now, timeZone))
  const days = (currentDay - day) / (24 * 60 * 60 * 1000)
  if (days <= 0) {
    return 'today'
  }
  if (days === 1) {
    return 'yesterday'
  }
  return `${days} days ago`
}

// "today", "yesterday" or "3 Dec", short enough to stand next to a name, with the year when it is
// another one.
export function shortDayText(isoText, timeZone, now = new Date()) {
  const key = dayKey(new Date(isoText), timeZone)
  const todayKey = dayKey(now, timeZone)
  if (key === todayKey) {
    return 'today'
  }
  if (key === dayBefore(todayKey)) {
    return 'yesterday'
  }
  return dateInWords(noonOf(key), {
    day: 'numeric',
    month: 'short',
    year: yearIfOther(key, todayKey),
    timeZone: 'UTC',
  })
}

// "Last done today", "Last done yesterday", "Last done 12 days ago", or
// "Never logged" for null.
export function lastDoneText(isoText, timeZone, now = new Date()) {
  if (!isoText) {
    return 'Never logged'
  }
  return `Last done ${daysAgoText(isoText, timeZone, now)}`
}
