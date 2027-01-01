// "Linn 8  Nora (you) 2", each with the dot of their color: the numbers of a few people in one line.
// On the points note, and under each name of "What it was".

import PersonDot from './PersonDot'

// numbers: [{ person, amount }]. No amount: only the name shows.
export default function PeopleNumbers({ numbers, members, userId, className = '' }) {
  return (
    <span className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {numbers.map(({ person, amount }, index) => (
        <span key={person.id} className="flex max-w-full min-w-0 items-center gap-1.5">
          <PersonDot person={person} members={members} />
          <span className="min-w-0 break-words">
            {index > 0 && <span className="sr-only">, </span>}
            {person.username}
            {person.id === userId && <span className="text-muted"> (you)</span>}
            {amount !== undefined && ` ${amount}`}
          </span>
        </span>
      ))}
    </span>
  )
}
