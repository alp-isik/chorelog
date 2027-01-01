// "Last done" on a chore's page: the day each person last did it, newest
// first, and the last 10 days. A day has a square for each person who did
// it, in their color and with their letters, so a day with two people has
// two squares, one on the other. A day with no log has an empty square.

import { lastLoggedTime } from '../chores/lastLogged'
import PersonMark from '../people/PersonMark'
import { dayName, daysAgoText } from '../time/time'
import { timesText } from './words'

// The people in the household, and the others with a square: the list
// explains the squares.
function peopleToShow({ people, days }) {
  return people
    .filter(
      (person) =>
        person.isMember || days.some((day) => day.people.some((other) => other.id === person.id)),
    )
    .sort((a, b) => lastLoggedTime(b) - lastLoggedTime(a))
}

// "Friday 18 December: Mia 2 times, Leo 1 time".
function dayText(day, today, people) {
  const doneBy = day.people.map(({ id, times }) => {
    const person = people.find((item) => item.id === id)
    return `${person.username} ${timesText(times)}`
  })
  return `${dayName(day.day, today)}: ${doneBy.join(', ') || 'not done'}`
}

// stats: the answer of GET /stats/chores/:id. userId: the person who looks. className: the room
// over it.
export default function ChoreLastDone({ stats, members, userId, className }) {
  const people = peopleToShow(stats)
  const today = stats.days.at(-1).day

  return (
    <section className={className}>
      <h2 className="font-marker text-xl font-bold">Last done</h2>
      <ul className="divide-y-2 divide-ink/15">
        {people.map((person) => (
          <li key={person.id} className="flex flex-wrap items-center gap-x-3 py-2.5">
            {/* The day goes under a long name before a word of it breaks. */}
            <span className="flex min-w-0 flex-[1_1_min-content] items-center gap-3">
              <PersonMark person={person} members={members} />
              <span className="min-w-0 font-marker text-lg leading-snug font-bold break-words">
                {person.username}
                {person.id === userId && <span className="font-normal text-muted"> (you)</span>}
              </span>
            </span>
            <span className="ml-auto shrink-0">
              {person.lastLoggedAt ? daysAgoText(person.lastLoggedAt, stats.timeZone) : 'never'}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-group flex items-baseline justify-between gap-3">
        <h3 className="font-marker text-xl font-bold">Last 10 days</h3>
        <span aria-hidden="true" className="text-sm font-bold">
          Today
        </span>
      </div>
      <ol className="mt-2 grid grid-cols-10 items-end gap-1">
        {stats.days.map((day) => (
          <li key={day.day} className="flex flex-col items-center gap-1">
            <span className="sr-only">{dayText(day, today, stats.people)}</span>
            {day.people.map(({ id }) => (
              <PersonMark
                key={id}
                person={stats.people.find((person) => person.id === id)}
                members={members}
                className="aspect-square w-full"
              />
            ))}
            {day.people.length === 0 && (
              <span
                aria-hidden="true"
                className="aspect-square w-full rounded-sm border-2 border-dashed border-ink/40"
              />
            )}
            <span
              aria-hidden="true"
              className={`text-sm ${day.day === today ? 'font-bold' : 'text-muted'}`}
            >
              {Number(day.day.slice(-2))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
