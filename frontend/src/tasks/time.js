// Times on the tasks page, in the device's time zone.

// The time of a log in the style of the device's language. A 24-hour language gets a 2-digit hour
// ("02:22"), a 12-hour one a plain hour ("2:22 AM"): '2-digit' there would give "02:22 AM".
export function makeTimeFormat(locale) {
  const uses12Hours = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12
  const hour = uses12Hours ? 'numeric' : '2-digit'
  return new Intl.DateTimeFormat(locale, { hour, minute: '2-digit' })
}

const timeFormat = makeTimeFormat(undefined)
const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

function isSameDay(a, b) {
  if (a.toDateString() === b.toDateString()) {
    return true
  }
  return false
}

// "Today 14:05", "Yesterday 09:10" or "Mon 3 Dec 18:00". In a 12-hour language: "Today 2:05 PM".
export function formatLogTime(isoText, now = new Date()) {
  const date = new Date(isoText)
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)

  let day = dayFormat.format(date)
  if (isSameDay(date, now)) {
    day = 'Today'
  } else if (isSameDay(date, yesterday)) {
    day = 'Yesterday'
  }
  return `${day} ${timeFormat.format(date)}`
}

// Whole days between two moments, by the days on the calendar: from 23:00
// to 01:00 the next day is 1 day. Math.round, because a day with a clock
// change has 23 or 25 hours.
function calendarDaysBetween(earlier, later) {
  const start = new Date(earlier.getFullYear(), earlier.getMonth(), earlier.getDate())
  const end = new Date(later.getFullYear(), later.getMonth(), later.getDate())
  return Math.round((end - start) / (24 * 60 * 60 * 1000))
}

// The time of an item's last log (lastLoggedAt) in ms, for sorting. Never
// logged sorts before every log.
export function lastLoggedTime(item) {
  if (!item.lastLoggedAt) {
    return -Infinity
  }
  return new Date(item.lastLoggedAt).getTime()
}

// "today", "yesterday" or "12 days ago", by the days on the calendar.
export function daysAgoText(isoText, now = new Date()) {
  const days = calendarDaysBetween(new Date(isoText), now)
  if (days <= 0) {
    return 'today'
  }
  if (days === 1) {
    return 'yesterday'
  }
  return `${days} days ago`
}

// "Last done today", "Last done yesterday", "Last done 12 days ago", or
// "Never logged" for null.
export function lastDoneText(isoText, now = new Date()) {
  if (!isoText) {
    return 'Never logged'
  }
  return `Last done ${daysAgoText(isoText, now)}`
}

// The value a datetime-local input wants: "2026-12-08T14:05", in local time.
export function toLocalInputValue(date) {
  const pad = (number) => String(number).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}
