// "How often" on the page of a chore or a room, for the picked period, in two lists.
// - Who did it: how often it was done, and each person's share of it, most first.
// - What it was: how often each option was picked and by whom, with the logs without a pick as
//   "Not named". The first 5 show, and "Show all" the rest. A kind (Pasta) is one line for all
//   its dishes, and a tap on it shows them. With only one dish, that dish is the line. Each name
//   says when it was logged last, like in the log sheet. For a room it is the chores that were
//   done there, and each one opens its page.

import { useId, useState } from 'react'
import { useKeptState } from '../browser/keptPlace'
import CardHeading from '../components/CardHeading'
import { FoldIcon } from '../components/icons'
import RowLink from '../components/RowLink'
import PeopleNumbers from '../people/PeopleNumbers'
import PersonMark from '../people/PersonMark'
import ShareBar from '../people/ShareBar'
import { periodText } from '../period/period'
import { dayKey, makeTimeFormat, shortDayText, today } from '../time/time'
import CountText from './CountText'
import { percentTexts, timesText } from './words'

const FIRST_OPTIONS = 5

function sumTimes(counts) {
  return counts.reduce((sum, count) => sum + count.times, 0)
}

// The one dish that all logs of a kind have, or else the line itself: a fold would open to the same
// line again.
function onlyDishOf(option) {
  const [dish] = option.names ?? []
  return dish?.times === option.times ? dish : option
}

// The names, and after them one more, label, for the logs with none of these names, if there are
// any. whole: { times, people } of all the logs together.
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

// When more than one person logged today, the time of each one, by the id of the person: it says who
// was last. {} for a period that is over.
function timesOfToday({ until, timeZone }, people) {
  const isOver = until !== null && new Date(until) <= new Date()
  const ofToday = people.filter(
    ({ lastLoggedAt }) => dayKey(new Date(lastLoggedAt), timeZone) === today(timeZone),
  )
  if (isOver || ofToday.length < 2) {
    return {}
  }
  const format = makeTimeFormat(undefined, timeZone)
  return Object.fromEntries(
    ofToday.map(({ id, lastLoggedAt }) => [id, format.format(new Date(lastLoggedAt))]),
  )
}

// The people who did it, most first. members: for their colors.
function whoDidIt(stats, members, userId) {
  const people = stats.people.filter((person) => person.times > 0).sort(byTimesThenName)
  return { people, members, userId, timeZone: stats.timeZone }
}

// Who did it: how often it was done, and the share of each person.
// stats: the answer of GET /stats/chores/:id, or of a room in the same shape (RoomStatsPage.jsx).
// userId: the person who looks. showsTimeToday: see timesOfToday. The page of a chore has "Last done"
// for that.
export function SharesOfPeople({ stats, members, userId, showsTimeToday = false }) {
  const { people } = whoDidIt(stats, members, userId)
  const percents = percentTexts(people.map((person) => person.times))
  const times = showsTimeToday ? timesOfToday(stats, people) : {}

  return (
    <div>
      <p className="text-muted">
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
            <span className="flex min-w-0 flex-[1_1_min-content] items-center gap-3">
              <PersonMark person={person} members={members} />
              <span className="min-w-0 font-marker text-lg leading-snug font-bold break-words">
                {person.username}
                {person.id === userId && <span className="font-normal text-muted"> (you)</span>}
                {times[person.id] && (
                  <span className="font-sans text-sm font-normal whitespace-nowrap text-muted">
                    <span className="sr-only">, last</span> today, {times[person.id]}
                  </span>
                )}
              </span>
            </span>
            <span className="ml-auto">
              <CountText times={person.times} className="font-bold" />, {percents[index]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// What it was. title: its heading. linkTo: for a list whose lines open a page, gives { to, state } for
// one line. isInCard: the heading is the title of the card around it.
export function SharesOfNames({
  stats,
  members,
  userId,
  title = 'What it was',
  linkTo,
  isInCard = false,
}) {
  const [showAll, setShowAll] = useKeptState('showAllShares', false)
  const who = whoDidIt(stats, members, userId)
  // No list when no log of the chore has a pick. Every log of a room has its chore.
  const named = stats.options.map(onlyDishOf)
  const canHaveUnnamed = named.length > 0 && !linkTo
  const allOptions = canHaveUnnamed ? withRest(named, stats, 'Not named') : named
  const options = showAll ? allOptions : allOptions.slice(0, FIRST_OPTIONS)

  if (allOptions.length === 0) {
    return null
  }

  const allButton = allOptions.length > FIRST_OPTIONS && (
    <button
      type="button"
      onClick={() => setShowAll((open) => !open)}
      aria-expanded={showAll}
      className="button-text mr-0 shrink-0 pr-0"
    >
      {showAll ? 'Show fewer' : `Show all ${allOptions.length}`}
      <FoldIcon open={showAll} />
    </button>
  )
  return (
    <div>
      {isInCard ? (
        <CardHeading beside={allButton}>{title}</CardHeading>
      ) : (
        <div className="mt-group flex flex-wrap items-center justify-between gap-x-1 gap-y-3">
          <h3 className="font-marker text-xl font-bold">{title}</h3>
          {allButton}
        </div>
      )}
      <ul aria-label={title} className="mt-1 divide-y-2 divide-ink/15">
        {options.map((option) => (
          <li key={option.id} className={linkTo && 'py-1'}>
            {option.names ? (
              <KindRow kind={option} who={who} />
            ) : (
              <NameRow name={option} who={who} link={linkTo?.(option)} />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// Who picked a name, most first: "Nora 5  You 3", or only "Nora" when nobody else did, as the
// count is beside it. Nothing when one person did the whole chore: "Who did it" says that.
// counts: [{ id, times }]. who: { people, members, userId, timeZone }, with the people who did the
// chore.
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

// "Carbonara yesterday". name: "Not named" has no last day.
function NameWithDay({ name, timeZone }) {
  return (
    <>
      {name.label}
      {name.lastLoggedAt && (
        <span className="font-sans text-sm font-normal whitespace-nowrap text-muted">
          {' '}
          <span className="sr-only">, last </span>
          {shortDayText(name.lastLoggedAt, timeZone)}
        </span>
      )}
    </>
  )
}

// With large text, the count goes on a line of its own.
function NameRow({ name, who, link }) {
  const words = (
    <>
      <span className="flex flex-wrap items-baseline gap-x-3">
        <span className="min-w-22 flex-1 font-marker font-bold break-words">
          <NameWithDay name={name} timeZone={who.timeZone} />
        </span>
        <CountText times={name.times} className="ml-auto" />
      </span>
      <WhoDidIt counts={name.people} who={who} />
    </>
  )
  return link ? <RowLink {...link}>{words}</RowLink> : <p className="py-2.5">{words}</p>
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
            <span className="min-w-0 font-marker font-bold break-words">
              <NameWithDay name={kind} timeZone={who.timeZone} />
            </span>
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
              <span className="min-w-0 break-words">
                <NameWithDay name={dish} timeZone={who.timeZone} />
              </span>
              <CountText times={dish.times} className="shrink-0" />
            </span>
            {!byOnePerson && <WhoDidIt counts={dish.people} who={who} />}
          </li>
        ))}
      </ul>
    </>
  )
}
