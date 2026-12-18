// "Done lately" on Stats: a sticky note per chore that was logged, newest
// first ("Dishes, today"), with the option of its last log ("Make dinner:
// Tacos"). The first 4 show, and "Show all" beside the heading the rest.

import { useState } from 'react'
import LoadFailed from '../components/LoadFailed'
import { daysAgoText } from '../tasks/time'
import { lastDoneChores } from './lastDone'

const FIRST_COUNT = 4

// tasks: what useFetch('/tasks') returns.
export default function DoneLately({ tasks }) {
  const [showAll, setShowAll] = useState(false)
  const chores = tasks.data ? lastDoneChores(tasks.data.tasks) : []
  const shown = showAll ? chores : chores.slice(0, FIRST_COUNT)
  const canShowAll = !tasks.error && chores.length > FIRST_COUNT

  function content() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (tasks.loading) {
      return <p className="mt-2 text-muted">Loading…</p>
    }
    if (chores.length === 0) {
      return (
        <p className="mt-2 text-muted">
          When a chore is logged, the day it was last done shows here.
        </p>
      )
    }
    return (
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {shown.map((chore) => (
          <li
            key={chore.id}
            className="rounded-sm bg-sticky px-3 pt-2.5 pb-3 text-on-sticky odd:-rotate-1 even:rotate-1"
          >
            <p className="font-marker leading-snug font-bold break-words">{chore.name}</p>
            {chore.option && <p className="leading-snug break-words">{chore.option.label}</p>}
            <p className="mt-1 text-sm font-bold first-letter:uppercase">
              {daysAgoText(chore.lastLoggedAt)}
            </p>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 font-marker text-2xl font-bold">Done lately</h2>
        {canShowAll && (
          <button
            type="button"
            onClick={() => setShowAll((open) => !open)}
            aria-expanded={showAll}
            className="button-outline shrink-0"
          >
            {showAll ? 'Show fewer' : `Show all ${chores.length}`}
          </button>
        )}
      </div>
      {content()}
    </section>
  )
}
