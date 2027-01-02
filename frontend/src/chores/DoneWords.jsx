// The words about who did a chore, on the line of its points (ChoreRow). A tick with a name is only
// for a chore that was done in all of its rooms: with some of them, the line counts, "1 of 10 rooms today".

import { TickIcon } from '../components/icons'
import { roomsWord } from '../rooms/roomsWord'
import { makeTimeFormat } from '../time/time'
import { nameAndTimes, peopleOfToday } from './lastHereLog'

// "✓ You, 18:16". Names that do not fit are cut, never the time. spoken: what a screen reader says
// for the tick.
export function Done({ names, time, spoken }) {
  return (
    <span className="flex max-w-full min-w-0 items-center gap-1">
      <span className="sr-only">, {spoken}</span>{' '}
      <span className="text-tick">
        <TickIcon />
      </span>
      <span className="truncate">{names}</span>
      {time && <span className="-ml-1">, {time}</span>}
    </span>
  )
}

// Every room was done today. logs: the newest one of each room, the newest first. One person: with
// the time of the last room. More people, or more than once: the names with how often, you first, as one
// time says nothing about two logs.
export function DoneRooms({ chore, logs, user, spoken }) {
  const people = peopleOfToday(chore, logs, user)
  const isOnce = people.length === 1 && people[0].times <= 1
  const time = makeTimeFormat(undefined, user.household.timeZone).format(new Date(logs[0].doneAt))
  return (
    <Done names={people.map(nameAndTimes).join(', ')} time={isOnce ? time : null} spoken={spoken} />
  )
}

// part: { count, of }, from lastHere. A narrow row says "1 of 10 today".
export function PartToday({ chore, part }) {
  return (
    <Words>
      {part.count} of {part.of}
      <span className="@max-[21rem]:hidden"> {roomsWord(chore)}</span> today
    </Words>
  )
}

export function Words({ children }) {
  return (
    <span className="truncate">
      <span className="sr-only">, </span>
      {children}
    </span>
  )
}
