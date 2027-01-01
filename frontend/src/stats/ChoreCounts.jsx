// The list on How often: each chore done in the period, most first, with a
// bar beside the others. For everyone, the bar is split into what each person
// did. A tap on a row opens the chore's page, with the same period.

import RowLink from '../components/RowLink'
import ShareBar from '../people/ShareBar'
import { chorePageFromHowOften } from './chorePage'
import { columnStart } from './columnStart'
import { timesText } from './words'

// chores: [{ id, name, label, times, people: [{ id, times }] }]. label: the name, with the place when
// another chore has it too. person: the id of the picked person, or null. query: the picked period, as usePeriod gives it.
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
    <ul className="wide-list mt-near divide-y-2 divide-ink/15">
      {chores.map((chore, index) => {
        const shares = sharesOf(chore)
        return (
          <li key={chore.id} {...columnStart(index, chores.length)} className="py-1">
            <RowLink {...chorePageFromHowOften(chore, query, person)}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-marker text-lg font-bold break-words">
                  {chore.label}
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
            </RowLink>
          </li>
        )
      })}
    </ul>
  )
}
