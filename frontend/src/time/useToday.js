// Today in the household's time zone ("2026-12-18"). A page that stays open
// past midnight draws again within a minute. A phone that sleeps stops the
// timer, and runs it when it wakes up.

import { useEffect, useState } from 'react'
import { today } from './time'

const CHECK_MS = 60 * 1000

export function useToday(timeZone) {
  const [, setDay] = useState(() => today(timeZone))

  // A new day draws the page again, the same day changes nothing.
  useEffect(() => {
    const timer = setInterval(() => setDay(today(timeZone)), CHECK_MS)
    return () => clearInterval(timer)
  }, [timeZone])

  return today(timeZone)
}
