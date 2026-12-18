// The list on How often: each chore done in the period, most first, with a
// bar beside the others. For everyone, the bar is split into what each person
// did. A tap on a row opens the chore's page, with the same period.

import { Link } from 'react-router'
import { ForwardIcon } from '../components/icons'
import ShareBar from '../people/ShareBar'
import { chorePage } from './chorePage'
import { timesText } from './words'

// chores: [{ id, name, times, people: [{ id, times }] }]. person: the id of the
// picked person, or null. query: the picked period, as usePeriod gives it.
export default function ChoreCounts({ chores, members, userId, person, query }) {
  const most = chores[0].times

  // The answer has no name for someone who is not in the household any more.
  function sharesOf(chore) {
    return chore.people.map(({ id, times }) => ({
      person: members.find((member) => member.id === id) ?? { id, username: 'someone who left' },
      amount: times,
    }))
  }

  // "Nora 7, You 4".
  function sharesText(shares) {
    return shares
      .map(
        (share) => `${share.person.id === userId ? 'You' : share.person.username} ${share.amount}`,
      )
      .join(', ')
  }

  return (
    <ul className="mt-2 divide-y-2 divide-ink/15">
      {chores.map((chore) => {
        const shares = sharesOf(chore)
        return (
          <li key={chore.id} className="py-1">
            <Link
              {...chorePage(chore, query, person)}
              className="-mx-3 flex items-center gap-3 rounded-lg py-2 pr-[5px] pl-3 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-marker text-lg font-bold break-words">
                    {chore.name}
                  </span>
                  <span aria-hidden="true" className="shrink-0 font-bold">
                    {chore.times}×
                  </span>
                  <span className="sr-only">
                    {timesText(chore.times)}
                    {!person && `: ${sharesText(shares)}`}
                  </span>
                </span>
                {/* At least 1.5rem, so a small bar still shows its colors. */}
                <span className="block min-w-6" style={{ width: `${(chore.times / most) * 100}%` }}>
                  <ShareBar shares={shares} members={members} />
                </span>
              </span>
              <ForwardIcon />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
