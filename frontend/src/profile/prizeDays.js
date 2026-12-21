// The prizes for days in a row with a log. A prize that was won once stays,
// also after the streak breaks: the longest streak wins them.

const PRIZE_DAYS = [5, 10, 20, 50, 100, 365]

// { prizes: [{ days, state }], next }. state: 'won', 'next' or 'ahead'. next: the
// days of the first prize that is not won, or null when all are.
export function prizesFor(longest) {
  const next = PRIZE_DAYS.find((days) => days > longest) ?? null
  const prizes = PRIZE_DAYS.map((days) => {
    if (days <= longest) {
      return { days, state: 'won' }
    }
    return { days, state: days === next ? 'next' : 'ahead' }
  })
  return { prizes, next }
}
