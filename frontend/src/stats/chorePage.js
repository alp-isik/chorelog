// The way to a chore's page, for a link: its address, and the state that goes
// along. The name shows there while the numbers load, and the arrow on it goes
// back to the page with the link. The address keeps the tab of the link open:
// /chores/18 under Chores, /stats/chores/18 under Stats.

// From Chores.
export function chorePageFromList(chore) {
  return { to: `/chores/${chore.id}`, state: { choreName: chore.name, back: '/' } }
}

// From How often, with the same period. query: like 'period=week' (usePeriod).
// person: the id of the person picked there, or null.
export function chorePage(chore, query, person) {
  const back = `/stats/how-often?${query}${person ? `&person=${person}` : ''}`
  return { to: `/stats/chores/${chore.id}?${query}`, state: { choreName: chore.name, back } }
}
