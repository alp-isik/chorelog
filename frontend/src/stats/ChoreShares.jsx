// "How often" on a chore's page, for the picked period: how often it was
// done, each person's share of it, most first, and what it was: how often
// each option was picked and by whom, and the logs without a pick as "Not named".
// The first 5 show, and "Show all" the rest. A kind (Pasta) is one line for all
// its dishes, and a tap on it shows them.

import { useId, useState } from 'react'
import { FoldIcon } from '../components/icons'
import PeopleNumbers from '../people/PeopleNumbers'
import PersonMark from '../people/PersonMark'
import ShareBar from '../people/ShareBar'
import { periodText } from '../period/period'
import CountText from './CountText'
import { percentTexts, timesText } from './words'

const FIRST_OPTIONS = 5

function sumTimes(counts) {
  return counts.reduce((sum, count) => sum + count.times, 0)
}

// The names, and after them the logs with none of these names, if there are any.
// whole: { times, people } of all of them together.
function withRest(names, whole, label) {
  const times = whole.times - sumTimes(names)
  if (times === 0) {
    return names
  }
  const namedPeople = names.flatMap((name) => name.people)
  const people = whole.people.map((person) => ({
    id: person.id,
    times: person.times - sumTimes(namedPeople.filter(({ id }) => id === person.id)),
  }))
  return [...names, { id: 'none', label, times, people }]
}

function byTimesThenName(a, b) {
  return b.times - a.times || a.username.localeCompare(b.username)
}

// stats: the answer of GET /stats/chores/:id. userId: the person who looks.
export default function ChoreShares({ stats, members, userId }) {
  const [showAll, setShowAll] = useState(false)

  // The logs under it say it.
  if (stats.times === 0) {
    return null
  }

  const people = stats.people.filter((person) => person.times > 0).sort(byTimesThenName)
  const percents = percentTexts(people.map((person) => person.times))
  const who = { people, members, userId }
  // No list when no log of the chore has a pick.
  const allOptions = stats.options.length > 0 ? withRest(stats.options, stats, 'Not named') : []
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
        {people.map((person, index) => (
          // With large text, the numbers go on a line of their own.
          <li key={person.id} className="flex flex-wrap items-center gap-x-3 py-2.5">
            <PersonMark person={person} members={members} />
            <span className="min-w-[30%] flex-1 font-marker text-lg leading-snug font-bold break-words">
              {person.username}
              {person.id === userId && <span className="font-normal text-muted"> (you)</span>}
            </span>
            <span className="ml-auto">
              <CountText times={person.times} className="font-bold" />, {percents[index]}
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
                className="button-text mr-0 shrink-0 pr-0"
              >
                {showAll ? 'Show fewer' : `Show all ${allOptions.length}`}
                <FoldIcon open={showAll} />
              </button>
            )}
          </div>
          <ul aria-label="What it was" className="mt-1 divide-y-2 divide-ink/15">
            {options.map((option) => (
              <li key={option.id}>
                {option.names ? (
                  <KindRow kind={option} who={who} />
                ) : (
                  <NameRow name={option} who={who} />
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

// Who picked a name, most first: "Nora 5  You 3", or only "Nora" when nobody else did, as the
// count is beside it. Nothing when one person did the whole chore: "Who did it" says that.
// counts: [{ id, times }]. who: { people, members, userId }, with the people who did the chore.
function WhoDidIt({ counts, who }) {
  if (who.people.length === 1) {
    return null
  }
  const doers = counts
    .filter((count) => count.times > 0)
    .map(({ id, times }) => ({ ...who.people.find((person) => person.id === id), times }))
    .sort(byTimesThenName)
  const numbers = doers.map((person) => ({
    person,
    amount: doers.length > 1 ? person.times : undefined,
  }))

  return (
    <span className="mt-0.5 block text-sm text-muted">
      <span className="sr-only">: </span>
      <PeopleNumbers numbers={numbers} members={who.members} userId={who.userId} />
    </span>
  )
}

function NameRow({ name, who }) {
  return (
    <p className="py-2.5">
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-marker font-bold break-words">{name.label}</span>
        <CountText times={name.times} className="shrink-0" />
      </span>
      <WhoDidIt counts={name.people} who={who} />
    </p>
  )
}

// A kind with its dishes. The logs of the kind itself, with no dish, come last.
function KindRow({ kind, who }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  // The line of the kind says it for all its dishes.
  const byOnePerson = kind.people.length === 1

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={id}
        className="block w-full rounded-lg py-2.5 text-left focus-visible:outline-3 focus-visible:outline-marker"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-1">
            <span className="min-w-0 font-marker font-bold break-words">{kind.label}</span>
            <FoldIcon open={open} />
          </span>{' '}
          <CountText times={kind.times} className="shrink-0" />
        </span>
        <WhoDidIt counts={kind.people} who={who} />
      </button>
      <ul id={id} hidden={!open} aria-label={kind.label} className="pb-2 pl-4 text-muted">
        {withRest(kind.names, kind, 'No dish named').map((dish) => (
          <li key={dish.id} className="py-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{dish.label}</span>
              <CountText times={dish.times} className="shrink-0" />
            </span>
            {!byOnePerson && <WhoDidIt counts={dish.people} who={who} />}
          </li>
        ))}
      </ul>
    </>
  )
}
