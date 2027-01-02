// The shape of the chart on History: where each line stands, how tall it is, and the same in words.

import { dateInWords, noonOf, yearIfOther } from '../time/time'
import { rangeText } from './chartPeriod'

export const HEIGHT = 44
// The lines have round ends: they start this far down, so an end touches the floor.
const FOOT = { week: 38, month: 41, year: 42, all: 39 }
const TOP = 7
// The height of a full line is at least so many chores: one chore a day is no full month.
const LOWEST_FULL = { week: 4, month: 4, year: 1, all: 1 }
// "joined" stands left of its day. In percent of the width, like the room between two years.
const JOINED_ROOM = 18
const YEAR_ROOM = 14
const DAY_MS = 24 * 60 * 60 * 1000

function daysIn({ from, to }) {
  return Math.round((noonOf(to) - noonOf(from)) / DAY_MS) + 1
}

// The middle of each bucket, in percent of the width. A bucket is as wide as its days.
export function placesOf(buckets) {
  const all = buckets.reduce((sum, bucket) => sum + daysIn(bucket), 0)
  let before = 0
  return buckets.map((bucket) => {
    const days = daysIn(bucket)
    const middle = ((before + days / 2) / all) * 100
    before += days
    return middle
  })
}

// The path of the lines of one person. One scale for everybody.
export function barsOf(person, { period, max }, places) {
  const foot = FOOT[period]
  const full = Math.max(max, LOWEST_FULL[period])
  return person.times
    .map((times, index) => {
      if (times === 0) {
        return ''
      }
      const tall = Math.max((times / full) * (foot - TOP), 2)
      return `M${places[index]} ${foot}V${foot - tall}`
    })
    .join('')
}

// Nothing done, and off for most of the days so far.
export function hasDot(person, bucket, index) {
  return person.times[index] === 0 && person.daysOff[index] * 2 > bucket.days
}

// Where the day stands on which the person joined, in percent, or null: not in these days, or no
// room for the word.
export function joinedAt({ joinedOn }, { from, to }) {
  if (joinedOn <= from || joinedOn > to) {
    return null
  }
  const daysBeforeIt = daysIn({ from, to: joinedOn }) - 1
  const at = (daysBeforeIt / daysIn({ from, to })) * 100
  return at > JOINED_ROOM ? at : null
}

// [{ text, at }] for the years of all time, from the newest back, as far as they have room.
export function yearLabels(buckets, places) {
  const years = new Set(buckets.map(({ from }) => from.slice(0, 4)))
  const labels = []
  for (const year of [...years].reverse()) {
    const own = places.filter((_, index) => buckets[index].from.startsWith(year))
    const at = (own[0] + own.at(-1)) / 2
    if (labels.length === 0 || labels.at(-1).at - at >= YEAR_ROOM) {
      labels.push({ text: year, at })
    }
  }
  return labels
}

// "on 28 December", "from 6 to 12 July" or "in July".
function whenWords(bucket, step, todayKey) {
  if (step === 'month') {
    const year = yearIfOther(bucket.from, todayKey)
    return `in ${dateInWords(noonOf(bucket.from), { month: 'long', year, timeZone: 'UTC' })}`
  }
  const days = rangeText(bucket, todayKey, 'long')
  return bucket.from === bucket.to ? `on ${days}` : `from ${days}`
}

// What the lines and dots of a person say, for a screen reader: "Most on 28 December: 5. 3 days
// off."
export function lineWords(person, { buckets, step, today }) {
  const most = Math.max(...person.times, 0)
  const daysOff = person.daysOff.reduce((sum, days) => sum + days, 0)
  const parts = []
  if (most > 0) {
    parts.push(`Most ${whenWords(buckets[person.times.indexOf(most)], step, today)}: ${most}.`)
  }
  if (daysOff > 0) {
    parts.push(daysOff === 1 ? '1 day off.' : `${daysOff} days off.`)
  }
  return parts.join(' ')
}
