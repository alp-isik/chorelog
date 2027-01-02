// The chores that an admin archived just now, in edit mode on Chores: { shownChores, isArchived,
// keep, giveBack, drop, forget }. The API leaves them out of the list, but each one stays in its place, so
// "Bring back" is where the tap was. They go when the admin opens "Archived", or leaves edit mode.

import { useState } from 'react'

// chores: the chores of the API. view: which chores show.
export function useArchivedHere(chores, view) {
  // [{ chore, index, isBack }]. index: its place in shownChores. isBack: brought back, and still
  // here until the API's list has it.
  const [kept, setKept] = useState([])

  const isInList = (id) => chores.some((chore) => chore.id === id)
  const isOver = ({ chore, isBack }) => view === 'archived' || (isBack && isInList(chore.id))
  if (kept.some(isOver)) {
    setKept(kept.filter((entry) => !isOver(entry)))
  }

  const shownChores = chores.filter(({ id }) => !kept.some(({ chore }) => chore.id === id))
  for (const { chore, index } of [...kept].sort((a, b) => a.index - b.index)) {
    shownChores.splice(index, 0, chore)
  }

  function keep(chore) {
    const index = shownChores.findIndex(({ id }) => id === chore.id)
    setKept((current) => [
      ...current.filter((entry) => entry.chore.id !== chore.id),
      { chore, index, isBack: false },
    ])
  }

  function giveBack(chore) {
    setKept((current) =>
      current.map((entry) => (entry.chore.id === chore.id ? { ...entry, isBack: true } : entry)),
    )
  }

  // It was deleted for good meanwhile.
  function drop(chore) {
    setKept((current) => current.filter((entry) => entry.chore.id !== chore.id))
  }

  function forget() {
    setKept([])
  }

  return {
    shownChores,
    isArchived: (id) => kept.some(({ chore, isBack }) => chore.id === id && !isBack),
    keep,
    giveBack,
    drop,
    forget,
  }
}
