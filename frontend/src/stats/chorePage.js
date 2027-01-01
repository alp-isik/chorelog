// The way to a chore's page, for a link: { to, state }. The state has the name, which shows
// while the numbers load, and the address that the arrow on the page goes back to. The tab of
// the link stays open: /chores/18 is under Chores, /history/chores/18 under History.

export function chorePageFromList(chore) {
  return { to: `/chores/${chore.id}`, state: { choreName: chore.name, back: '/' } }
}

// back: the address of the list of logs, with its picks.
export function chorePageFromLog(chore, back) {
  return { to: `/history/chores/${chore.id}`, state: { choreName: chore.name, back } }
}

// The page opens on the same period. query: like 'period=week' (usePeriod).
// person: the id of the person picked there, or null.
export function chorePageFromHowOften(chore, query, person) {
  const back = `/history/how-often?${query}${person ? `&person=${person}` : ''}`
  return { to: `/history/chores/${chore.id}?${query}`, state: { choreName: chore.name, back } }
}

// chore: a row of "What was done", { id, label }. The page opens on the same period.
export function chorePageFromRoom(chore, roomId, query) {
  const back = `/history/rooms/${roomId}?${query}`
  return { to: `/history/chores/${chore.id}?${query}`, state: { choreName: chore.label, back } }
}
