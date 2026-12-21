// "How often" on a chore's page, for the picked period: how often it was
// done, each person's share of it, most first, and what it was: how often
// each option was picked, and the logs without a pick as "Not named". The
// first 5 show, and "Show all" the rest.

import { useState } from 'react'
import { periodText } from '../period/period'
import PersonMark from '../people/PersonMark'
import ShareBar from '../people/ShareBar'
import { EMPTY_TEXTS, percentText, timesText } from './words'

const FIRST_OPTIONS = 5

// [{ id, label, times }], or none when no log of the chore has a pick.
function whatItWas(stats) {
  const named = stats.options.reduce((sum, option) => sum + option.times, 0)
  if (named === 0 || named === stats.times) {
    return stats.options
  }
  return [...stats.options, { id: 'none', label: 'Not named', times: stats.times - named }]
}

// stats: the answer of GET /stats/chores/:id. userId: the person who looks.
export default function ChoreShares({ stats, members, userId }) {
  const [showAll, setShowAll] = useState(false)

  if (stats.times === 0) {
    return <p className="mt-2 text-lg text-muted">{EMPTY_TEXTS[stats.period]}</p>
  }

  const people = stats.people
    .filter((person) => person.times > 0)
    .sort((a, b) => b.times - a.times || a.username.localeCompare(b.username))
  const allOptions = whatItWas(stats)
  const options = showAll ? allOptions : allOptions.slice(0, FIRST_OPTIONS)

  return (
    <>
      <p className="mt-2 text-muted">
        {[periodText(stats), `Done ${timesText(stats.times)}.`].filter(Boolean).join(' ')}
      </p>
      <ShareBar
        shares={people.map((person) => ({ person, amount: person.times }))}
        members={members}
      />
      <ul aria-label="Who did it" className="mt-1 divide-y-2 divide-ink/15">
        {people.map((person) => (
          // With large text, the numbers go on a line of their own.
          <li key={person.id} className="flex flex-wrap items-center gap-x-3 py-2.5">
            <PersonMark person={person} members={members} />
            <span className="min-w-[30%] flex-1 font-marker text-lg leading-snug font-bold break-words">
              {person.username}
              {person.id === userId && <span className="font-normal text-muted"> (you)</span>}
            </span>
            <span className="ml-auto">
              <CountText times={person.times} className="font-bold" />,{' '}
              {percentText(person.times, stats.times)}
            </span>
          </li>
        ))}
      </ul>

      {allOptions.length > 0 && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-marker text-xl font-bold">What it was</h3>
            {allOptions.length > FIRST_OPTIONS && (
              <button
                type="button"
                onClick={() => setShowAll((open) => !open)}
                aria-expanded={showAll}
                className="button-outline shrink-0"
              >
                {showAll ? 'Show fewer' : `Show all ${allOptions.length}`}
              </button>
            )}
          </div>
          <ul aria-label="What it was" className="mt-1 divide-y-2 divide-ink/15">
            {options.map((option) => (
              <li key={option.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0 font-marker font-bold break-words">{option.label}</span>
                <CountText times={option.times} className="shrink-0" />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

// "15×" on screen, like every count, and "15 times" for a screen reader.
function CountText({ times, className }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{times}×</span>
      <span className="sr-only">{timesText(times)}</span>
    </span>
  )
}
