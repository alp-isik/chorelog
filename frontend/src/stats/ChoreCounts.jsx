// The list on How often: each chore done in the period (GET /stats), most
// first, with a bar beside the others and the change from the period before.
// A chore logged only in the period before shows with 0, so a drop shows
// too. A tap on a row opens the chore's page, with the same period.

import { Link } from 'react-router'
import { ForwardIcon } from '../components/icons'
import { chorePage } from './chorePage'
import { previousName, timesText } from './words'

// "+2" on screen, and "2 more than ..." for a screen reader. null: no
// period before (All).
function Change({ times, previousTimes, before }) {
  if (previousTimes === null) {
    return null
  }
  const difference = times - previousTimes
  let shown = 'same'
  let spoken = `the same as ${before}`
  if (difference > 0) {
    shown = `+${difference}`
    spoken = `${difference} more than ${before}`
  }
  if (difference < 0) {
    shown = `−${-difference}`
    spoken = `${-difference} fewer than ${before}`
  }
  return (
    <>
      <span aria-hidden="true" className="ml-2 text-sm text-muted">
        {shown}
      </span>
      <span className="sr-only">, {spoken}</span>
    </>
  )
}

// query: the picked period, as usePeriod gives it.
export default function ChoreCounts({ stats, query }) {
  const before = previousName(stats)
  const most = Math.max(...stats.chores.map((chore) => chore.times))

  return (
    <ul className="mt-3 divide-y-2 divide-ink/15">
      {stats.chores.map((chore) => (
        <li key={chore.id} className="py-1">
          <Link
            {...chorePage(chore, query)}
            className="-mx-3 flex items-center gap-3 rounded-lg py-2 pr-[5px] pl-3 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-marker text-lg font-bold break-words">
                  {chore.name}
                </span>
                <span className="shrink-0 whitespace-nowrap">
                  <span className="font-bold">{timesText(chore.times)}</span>
                  <Change times={chore.times} previousTimes={chore.previousTimes} before={before} />
                </span>
              </span>
              {/* The bar only repeats the number beside it. */}
              <span aria-hidden="true" className="mt-1.5 block h-2 rounded-full bg-ink/10">
                <span
                  className="block h-full rounded-full bg-marker"
                  style={{ width: `${most > 0 ? (chore.times / most) * 100 : 0}%` }}
                />
              </span>
            </span>
            <ForwardIcon />
          </Link>
        </li>
      ))}
    </ul>
  )
}
