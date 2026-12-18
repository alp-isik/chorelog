// "Done lately" on Stats: a sticky note per chore that was logged, newest
// first ("Dishes, today"), with the option of its last log ("Make dinner:
// Tacos"). The first 4 show, and "Show all" beside the heading the rest. A
// tap on a note opens the chore's page.

import { Link } from 'react-router'
import { ForwardIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import ShowAllButton from '../components/ShowAllButton'
import { useKeptState } from '../keptPlace'
import { daysAgoText } from '../tasks/time'
import { chorePage } from './chorePage'
import { lastDoneChores } from './lastDone'

const FIRST_COUNT = 4

// tasks: what useFetch('/tasks') returns. query: the picked period, as
// usePeriod gives it.
export default function DoneLately({ tasks, query, timeZone }) {
  const [showAll, setShowAll] = useKeptState('lately', false)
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
          <li key={chore.id} className="flex odd:-rotate-1 even:rotate-1">
            <Link
              {...chorePage(chore, query)}
              className="flex min-w-0 flex-1 flex-col rounded-sm bg-sticky pt-2.5 pr-1.5 pb-2 pl-3 text-on-sticky focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
            >
              <span className="pr-1.5 font-marker leading-snug font-bold break-words">
                {chore.name}
              </span>
              {chore.option && (
                <span className="pr-1.5 leading-snug break-words">{chore.option.label}</span>
              )}
              {/* At the bottom, so two notes side by side line up. */}
              <span className="mt-auto flex items-center justify-between gap-1 pt-1">
                <span className="text-sm font-bold first-letter:uppercase">
                  {daysAgoText(chore.lastLoggedAt, timeZone)}
                </span>
                <ForwardIcon />
              </span>
            </Link>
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
          <ShowAllButton
            count={chores.length}
            open={showAll}
            onToggle={() => setShowAll((open) => !open)}
          />
        )}
      </div>
      {content()}
    </section>
  )
}
