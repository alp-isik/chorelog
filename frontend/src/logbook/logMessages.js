// The words of the message at the top after a log, an undo, a remove or a new day.

import { earnedLabel, pointsText } from '../chores/chorePoints'
import { showsPoints } from '../points/pointsShown'
import { fullRoomName, inSentence, placeOfLog } from '../rooms/placeText'
import { roomsForChore, roomsOnFloor, sameRooms } from '../rooms/roomsOfChore'
import { dayInText, dayKey, forDay, hasRealTime, makeTimeFormat, today } from '../time/time'

// "Gym: Push" for a log with an option, "Vacuum: Whole home" for one in rooms, else the chore's name.
export function loggedName(completion, home) {
  const place = placeOfLog(completion, completion.task, home)
  const details = [completion.option?.label, place].filter(Boolean)
  return [completion.task.name, details.join(', ')].filter(Boolean).join(': ')
}

// "Maya", "Maya and Jonas" or "Maya and 2 others". people: [{ id, username }], as everywhere here.
function namesText(people) {
  const [first, ...rest] = people
  if (rest.length === 0) {
    return first.username
  }
  return `${first.username} and ${rest.length === 1 ? rest[0].username : `${rest.length} others`}`
}

// The other logs of the chore on the day of this one: "Maya did it too, at 18:20.", "Maya and
// Jonas did it yesterday too.", or "You already did it at 18:20." with no people.
function sameDayText({ people, completedAt }, timeZone) {
  const doneAt = new Date(completedAt)
  const day = dayInText(dayKey(doneAt, timeZone), timeZone)
  const isNamedDay = day === 'today' || day === 'yesterday'
  const dayWords = isNamedDay ? day : 'that day'
  const time =
    day === 'today' && hasRealTime(doneAt, timeZone)
      ? makeTimeFormat(undefined, timeZone).format(doneAt)
      : null
  if (people.length === 0) {
    return `You already did it ${time ? `at ${time}` : dayWords}.`
  }
  // One time says nothing about two people.
  if (people.length === 1 && time) {
    return `${namesText(people)} did it too, at ${time}.`
  }
  return `${namesText(people)} did it ${dayWords} too.`
}

// "the downstairs living room", "upstairs", "3 of these rooms". A name of their own keeps its capital
// and gets no "the": "Nora's den". rooms: some of the rooms of a log.
function roomsInSentence(rooms, home) {
  const floor = home.floors.find((one) => sameRooms(rooms, roomsOnFloor(one, home)))
  if (rooms.length > 1 && !floor) {
    return `${rooms.length} of these rooms`
  }
  const room = home.rooms.find(({ id }) => id === rooms[0].id) ?? rooms[0]
  const name = rooms.length === 1 ? fullRoomName(room, home) : floor.name
  const words = inSentence(name)
  const isPlain = words === name || /^(down|up)stairs$/.test(words)
  return isPlain ? words : `the ${words}`
}

// The same for a log in rooms: only the others who did one of its rooms, and which one. "Maya did it
// too" is only for who did all of them. '' when nobody did, or when the app does not know it:
// sameDay does not say the rooms, but the list of chores had the logs of today. othersBefore: those.
function othersInRoomsText({ rooms, completedAt }, people, othersBefore, home, timeZone) {
  const isOfToday = (log) => dayKey(new Date(log.completedAt), timeZone) === today(timeZone)
  if (!isOfToday({ completedAt })) {
    return ''
  }
  // By the id of a person: two can have the same name.
  const doneBy = new Map()
  for (const log of othersBefore) {
    const shared = rooms.filter(({ id }) => log.rooms?.some((room) => room.id === id))
    // A log of someone who is not in people was removed since.
    if (shared.length > 0 && isOfToday(log) && people.some(({ id }) => id === log.userId)) {
      doneBy.set(log.userId, [...(doneBy.get(log.userId) ?? []), { log, shared }])
    }
  }
  // In the order of the logs: the last one first.
  const others = [...doneBy.keys()].map((id) => people.find((person) => person.id === id))
  if (others.length === 0) {
    return ''
  }
  const roomsOf = (person) =>
    rooms.filter(({ id }) =>
      doneBy.get(person.id).some(({ shared }) => shared.some((room) => room.id === id)),
    )
  const didAll = others.every((person) => roomsOf(person).length === rooms.length)
  if (others.length > 1) {
    return didAll
      ? `${namesText(others)} did it today too.`
      : `${namesText(others)} did some of these rooms today.`
  }

  const [person] = others
  const logs = doneBy.get(person.id)
  if (didAll) {
    const isOneLog = logs[0].shared.length === rooms.length
    return isOneLog
      ? sameDayText({ people: others, completedAt: logs[0].log.completedAt }, timeZone)
      : `${person.username} did it today too.`
  }
  const doneAt = new Date(logs[0].log.completedAt)
  const when =
    logs.length === 1 && hasRealTime(doneAt, timeZone)
      ? `at ${makeTimeFormat(undefined, timeZone).format(doneAt)}`
      : 'today'
  return `${person.username} did ${roomsInSentence(roomsOf(person), home)} ${when}.`
}

// Who else did the chore that day, or ''.
function othersText({ completion, sameDay, othersBefore = [] }, home, timeZone) {
  if (sameDay.people.length === 0) {
    return ''
  }
  // Every log of a chore with one room is in that room.
  const hasRooms = completion.rooms?.length > 0
  const hasOneRoom =
    completion.task.roomScope !== 'home' && roomsForChore(completion.task, home).length === 1
  if (!hasRooms || hasOneRoom) {
    return sameDayText(sameDay, timeZone)
  }
  return othersInRoomsText(completion, sameDay.people, othersBefore, home, timeZone)
}

// Who did the chore before on that day, or ''. You and somebody else: "You already did it at 17:38,
// and Maya at 18:20."
function alsoDoneText(answer, home, timeZone) {
  const { sameDay } = answer
  if (!sameDay) {
    return ''
  }
  const others = othersText(answer, home, timeZone)
  if (!sameDay.myLastAt) {
    return others
  }
  const mine = sameDayText({ people: [], completedAt: sameDay.myLastAt }, timeZone)
  if (!others) {
    return mine
  }
  // Short, or the message covers the heading of the page on a narrow phone.
  return `${mine.slice(0, -1)}, and ${others.replace(' did it too, at ', ' at ')}`
}

// "+6 pts", or null for a log worth no points, and in a household that hides them.
function earnedText(completion, user) {
  return showsPoints(user) ? earnedLabel(completion.pointsEarned) : null
}

// completion and sameDay: the API's answer to a log. othersBefore: the logs of today by the others,
// as the list of chores has them, the newest first. isOlderTry: not what the person sent now,
// but the try before it (chores/sendLog.js). isNewKind: a log of today got another kind of dinner, and
// nothing was added. user: the person who logged it.
// home: see useHome.
export function loggedText(answer, user, home) {
  const { completion, isOlderTry, isNewKind } = answer
  if (isNewKind) {
    return `Changed dinner to ${completion.option.label}.`
  }
  const { timeZone } = user.group
  const day = dayKey(new Date(completion.completedAt), timeZone)
  const name = `${loggedName(completion, home)}${forDay(day, timeZone)}`
  if (isOlderTry) {
    return `Your first try was logged after all: ${completion.quantity}× ${name}. Not right? Take it back and log it again.`
  }
  const earned = earnedText(completion, user)
  const logged = earned ? `Logged ${name}, ${earned}` : `Logged ${name}`
  const alsoDone = alsoDoneText(answer, home, timeZone)
  if (!alsoDone) {
    return earned ? logged : `${logged}.`
  }
  return `${logged}. ${alsoDone}`
}

// "Removed Dishes, -6 pts", after Undo and after Remove.
export function removedText(completion, user, home) {
  const earned = earnedText(completion, user)
  if (!earned) {
    return `Removed ${loggedName(completion, home)}.`
  }
  return `Removed ${loggedName(completion, home)}, ${earned.replace('+', '-')}`
}

function sumOfPoints(logs, user) {
  if (!showsPoints(user)) {
    return 0
  }
  return logs.reduce((sum, log) => sum + log.pointsEarned, 0)
}

// 'Remove Nora's "Dishes"? They lose 4 pts.' or "Remove 3 of your logs? You lose 12 pts.", and for the
// logs of more than one person "Remove 3 logs, 1 of yours and 2 of Nora's? Together you lose 12 pts."
export function removePickedQuestion(logs, user, home) {
  // By id: two people can have the same name.
  const people = new Map()
  const isYours = logs.some((log) => log.user.id === user.id)
  if (isYours) {
    // Yours come first.
    people.set(user.id, [])
  }
  for (const log of logs) {
    people.set(log.user.id, [...(people.get(log.user.id) ?? []), log])
  }
  const isOnePerson = people.size === 1
  const points = sumOfPoints(logs, user)
  let loss = ''
  if (points > 0) {
    const one = isYours ? 'You' : 'They'
    const who = isOnePerson ? one : `Together ${one.toLowerCase()}`
    loss = ` ${who} lose ${pointsText(points)}.`
  }

  if (isOnePerson) {
    const whose = isYours ? 'your' : `${logs[0].user.username}'s`
    const what =
      logs.length === 1
        ? `${whose} "${loggedName(logs[0], home)}"`
        : `${logs.length} of ${whose} logs`
    return `Remove ${what}?${loss}`
  }
  const parts = [...people].map(([id, theirs]) => {
    const whose = id === user.id ? 'yours' : `${theirs[0].user.username}'s`
    return `${theirs.length} of ${whose}`
  })
  const list = `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
  return `Remove ${logs.length} logs, ${list}?${loss}`
}

// "Removed 3 logs, -12 pts"
export function removedPickedText(logs, user, home) {
  if (logs.length === 1) {
    return removedText(logs[0], user, home)
  }
  const what = `Removed ${logs.length} logs`
  const points = sumOfPoints(logs, user)
  return points === 0 ? `${what}.` : `${what}, -${pointsText(points).replace(' ', '\u00a0')}`
}

// "Moved Dishes to yesterday." log: with its new day.
export function movedText(log, home, timeZone) {
  const day = dayInText(dayKey(new Date(log.completedAt), timeZone), timeZone)
  return `Moved ${loggedName(log, home)} to ${day}.`
}
