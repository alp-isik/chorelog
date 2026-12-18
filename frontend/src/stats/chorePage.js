// The way to a chore's page, for a link on Stats: its address, and the state
// that goes along. The name shows there while the numbers load, and the
// arrow on it goes back to Stats with the same period.

// query: the picked period, like 'period=week' (usePeriod).
export function chorePage(chore, query) {
  return {
    to: `/stats/chores/${chore.id}?${query}`,
    state: { choreName: chore.name, back: `/stats?${query}` },
  }
}
