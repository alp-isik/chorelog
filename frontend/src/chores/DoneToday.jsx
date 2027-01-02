// Who did a chore today, on the line of its points (ChoreRow). One log: "✓ You, 18:16". More:
// each person, you first and then most logs first, with how often when it is more than once:
// "✓ You, Linn 2×".
// Nothing on a chore that nobody did today. today: from howMuchToday.

import { makeTimeFormat } from '../time/time'
import { Done, DoneRooms, PartToday } from './DoneWords'
import { nameAndTimes } from './lastHereLog'

export default function DoneToday({ chore, user, today }) {
  if (!today) {
    return null
  }
  if (today.part) {
    return <PartToday chore={chore} part={today.part} />
  }
  if (today.logs) {
    return <DoneRooms chore={chore} logs={today.logs} user={user} spoken="done today by" />
  }
  const nameOf = (person) => (person.id === user.id ? 'You' : person.username)
  const times = chore.peopleToday.reduce((total, person) => total + person.times, 0)

  if (times > 1) {
    // A long line is cut at its end, and you look for yourself.
    const isYou = (person) => person.id === user.id
    const youFirst = chore.peopleToday.toSorted((a, b) => isYou(b) - isYou(a))
    const people = youFirst.map((person) =>
      nameAndTimes({ name: nameOf(person), times: person.times }),
    )
    return <Done names={people.join(', ')} spoken={`done ${times} times today:`} />
  }
  const time = makeTimeFormat(undefined, user.household.timeZone)
  return (
    <Done
      names={nameOf(chore.lastLoggedBy)}
      time={time.format(new Date(chore.lastLoggedAt))}
      spoken="done today by"
    />
  )
}
