// "How often" on a chore's page, for the picked period: how often it was
// done, each person's share of it, most first, and how often each option
// was picked. The first 5 options show, and "Show all" the rest.

import { useState } from 'react'
import ShowAllButton from '../components/ShowAllButton'
import { periodText } from '../period/period'
import PersonMark from '../people/PersonMark'
import ShareBar from '../people/ShareBar'
import { EMPTY_TEXTS, percentText, timesText } from './words'

const FIRST_OPTIONS = 5

// stats: the answer of GET /stats/chores/:id. userId: the person who looks.
export default function ChoreShares({ stats, members, userId }) {
  const [showAll, setShowAll] = useState(false)

  if (stats.times === 0) {
    return <p className="mt-4 text-lg text-muted">{EMPTY_TEXTS[stats.period]}</p>
  }

  const people = stats.people
    .filter((person) => person.times > 0)
    .sort((a, b) => b.times - a.times || a.username.localeCompare(b.username))
  const options = showAll ? stats.options : stats.options.slice(0, FIRST_OPTIONS)

  return (
    <>
      <p className="mt-4 text-muted">
        {periodText(stats)} Done {timesText(stats.times)}.
      </p>
      <ShareBar
        shares={people.map((person) => ({ person, amount: person.times }))}
        members={members}
      />
      <ul aria-label="Who did it" className="mt-1 divide-y-2 divide-ink/15">
        {people.map((person) => (
          <li key={person.id} className="flex items-center gap-3 py-2.5">
            <PersonMark person={person} members={members} />
            <span className="min-w-0 flex-1 font-marker text-lg leading-snug font-bold break-words">
              {person.username}
              {person.id === userId && <span className="font-normal text-muted"> (you)</span>}
            </span>
            <span className="shrink-0">
              <span className="font-bold">{timesText(person.times)}</span>,{' '}
              {percentText(person.times, stats.times)}
            </span>
          </li>
        ))}
      </ul>

      {stats.options.length > 0 && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-marker text-xl font-bold">Options</h3>
            {stats.options.length > FIRST_OPTIONS && (
              <ShowAllButton
                count={stats.options.length}
                open={showAll}
                onToggle={() => setShowAll((open) => !open)}
              />
            )}
          </div>
          <ul aria-label="Options" className="mt-1 divide-y-2 divide-ink/15">
            {options.map((option) => (
              <li key={option.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0 font-marker font-bold break-words">{option.label}</span>
                <span className="shrink-0">{timesText(option.times)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
