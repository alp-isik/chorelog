// "Last done" on Stats: a sticky note per chore that was logged, the one
// done longest ago first ("Clean the oven, 41 days ago"), with the option of
// its last log ("Make dinner: Tacos"). The first 4 show, "Show all" the rest.

import { useState } from 'react'
import { daysAgoText } from '../tasks/time'
import { lastDoneChores } from './lastDone'

const FIRST_COUNT = 4

export default function LastDoneNotes({ tasks }) {
  const [showAll, setShowAll] = useState(false)
  const chores = lastDoneChores(tasks)

  if (chores.length === 0) {
    return (
      <p className="mt-2 text-muted">
        When a chore is logged, the day it was last done shows here.
      </p>
    )
  }

  const shown = showAll ? chores : chores.slice(0, FIRST_COUNT)
  return (
    <>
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
      {chores.length > FIRST_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((open) => !open)}
          aria-expanded={showAll}
          className="button-outline mt-4"
        >
          {showAll ? 'Show fewer' : `Show all ${chores.length}`}
        </button>
      )}
    </>
  )
}
