// The chores that an admin archived just now, in edit mode on Chores: { shownTasks, isArchived,
// keep, giveBack, drop, forget }. The API leaves them out of the list, but each one stays in its place, so
// "Bring back" is where the tap was. They go when the admin opens "Archived", or leaves edit mode.

import { useState } from 'react'

// tasks: the chores of the API. view: which chores show.
export function useArchivedHere(tasks, view) {
  // [{ task, index, isBack }]. index: its place in shownTasks. isBack: brought back, and still
  // here until the API's list has it.
  const [kept, setKept] = useState([])

  const isInList = (id) => tasks.some((task) => task.id === id)
  const isOver = ({ task, isBack }) => view === 'archived' || (isBack && isInList(task.id))
  if (kept.some(isOver)) {
    setKept(kept.filter((entry) => !isOver(entry)))
  }

  const shownTasks = tasks.filter(({ id }) => !kept.some(({ task }) => task.id === id))
  for (const { task, index } of [...kept].sort((a, b) => a.index - b.index)) {
    shownTasks.splice(index, 0, task)
  }

  function keep(task) {
    const index = shownTasks.findIndex(({ id }) => id === task.id)
    setKept((current) => [
      ...current.filter((entry) => entry.task.id !== task.id),
      { task, index, isBack: false },
    ])
  }

  function giveBack(task) {
    setKept((current) =>
      current.map((entry) => (entry.task.id === task.id ? { ...entry, isBack: true } : entry)),
    )
  }

  // It was deleted for good meanwhile.
  function drop(task) {
    setKept((current) => current.filter((entry) => entry.task.id !== task.id))
  }

  function forget() {
    setKept([])
  }

  return {
    shownTasks,
    isArchived: (id) => kept.some(({ task, isBack }) => task.id === id && !isBack),
    keep,
    giveBack,
    drop,
    forget,
  }
}
