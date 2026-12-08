// Times on the tasks page, in the device's time zone.

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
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

// "Today 14:05", "Yesterday 09:10" or "Mon 3 Dec 18:00".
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

// The value a datetime-local input wants: "2026-12-08T14:05", in local time.
export function toLocalInputValue(date) {
  const pad = (number) => String(number).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}
