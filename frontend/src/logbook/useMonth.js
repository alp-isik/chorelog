// The month picked on Stats ("2026-11"), or null for all of them. The pick is in the address
// (?month=2026-11), so Back and a reload keep it.

import { useLocation, useSearchParams } from 'react-router'
import { dayBefore } from '../time/time'

const MONTH = /^2\d{3}-(0[1-9]|1[0-2])$/

// Returns [month, pickMonth].
export function useMonth() {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const asked = params.get('month')
  const month = MONTH.test(asked) ? asked : null

  function pickMonth(picked) {
    const next = new URLSearchParams(params)
    if (picked) {
      next.set('month', picked)
    } else {
      next.delete('month')
    }
    setParams(next, { replace: true, state })
  }

  return [month, pickMonth]
}

// '?person=2&month=2026-11', or '' for all logs of everyone: Stats, and How often on the way
// back to it.
export function listSearch(person, month) {
  const query = new URLSearchParams({ ...(person && { person }), ...(month && { month }) })
  return query.size > 0 ? `?${query}` : ''
}

// { from: "2026-11-01", to: "2026-11-30" } for "2026-11".
export function daysOfMonth(month) {
  const [year, number] = month.split('-').map(Number)
  const nextMonth = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10)
  return { from: `${month}-01`, to: dayBefore(nextMonth) }
}
