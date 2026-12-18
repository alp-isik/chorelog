// "How often" on Stats: each chore logged in the period (GET /stats), most
// first, with a bar beside the others, the change from the period before,
// and who logged it. A chore with options lists them under it. A chore
// logged only in the period before shows with 0, so a drop shows too.

import { previousName } from './compare'

function timesText(count) {
  return count === 1 ? '1 time' : `${count} times`
}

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

function peopleText(people) {
  return people.map((person) => `${person.username} ${person.times}`).join(', ')
}

export default function ChoreCounts({ stats }) {
  const before = previousName(stats)
  const most = Math.max(...stats.chores.map((chore) => chore.times))

  return (
    <ul className="mt-3 divide-y-2 divide-ink/15">
      {stats.chores.map((chore) => (
        <li key={chore.id} className="py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 font-marker text-lg font-bold break-words">{chore.name}</span>
            <span className="shrink-0 whitespace-nowrap">
              <span className="font-bold">{timesText(chore.times)}</span>
              <Change times={chore.times} previousTimes={chore.previousTimes} before={before} />
            </span>
          </div>
          {/* The bar only repeats the number beside it. */}
          <div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-ink/10">
            <div
              className="h-full rounded-full bg-marker"
              style={{ width: `${most > 0 ? (chore.times / most) * 100 : 0}%` }}
            />
          </div>
          {chore.people.length > 0 && (
            <p className="mt-1 text-muted break-words">
              <span className="sr-only">By </span>
              {peopleText(chore.people)}
            </p>
          )}
          {chore.options.length > 0 && (
            <ul
              aria-label={`${chore.name} options`}
              className="mt-2 ml-1 border-l-2 border-ink/20 pl-3"
            >
              {chore.options.map((option) => (
                <li key={option.id} className="flex items-baseline justify-between gap-3 py-0.5">
                  <span className="min-w-0 break-words">{option.label}</span>
                  <span className="shrink-0 whitespace-nowrap">
                    {timesText(option.times)}
                    <Change
                      times={option.times}
                      previousTimes={option.previousTimes}
                      before={before}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}
