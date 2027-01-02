// "Nora won December", for the note on Chores in the first days of a new month. { text, loading,
// reload }: text is '' on every other day, and when nobody won that month.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'
import { dayBefore } from '../time/time'
import { useToday } from '../time/useToday'
import { showsPoints } from './pointsShown'
import { monthText } from './words'

const DAYS_SHOWN = 3

// "You and Nora", "Elias, Jonas and Nora".
function namesText(winners, userId) {
  const names = winners.map((winner) => (winner.id === userId ? 'You' : winner.username))
  names.sort((a, b) => (b === 'You') - (a === 'You'))
  return new Intl.ListFormat('en-GB').format(names)
}

// memberCount: someone who lives alone has no race to win, but sees a month that a person who
// left has won.
export function useMonthWinner({ id: userId, household }, memberCount) {
  const day = useToday(household.timeZone)
  // A page that stays open into the new month does not wait for the winner: its chores show.
  const [openedOn] = useState(day)
  const isNew = showsPoints({ household }) && Number(day.slice(8)) <= DAYS_SHOWN
  const { data, loading, reload } = useFetch(isNew ? '/household/winners' : null)

  function text() {
    const lastMonth = dayBefore(`${day.slice(0, 7)}-01`).slice(0, 7)
    const won = data?.months.find(({ month }) => month === lastMonth)
    if (!won || (memberCount === 1 && won.winners.every((winner) => winner.id === userId))) {
      return ''
    }
    // No year, also in January: it was last month.
    return `${namesText(won.winners, userId)} won ${monthText(lastMonth, lastMonth)}`
  }

  return { text: isNew ? text() : '', loading: loading && day === openedOn, reload }
}
