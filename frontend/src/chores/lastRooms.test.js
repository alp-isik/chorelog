// Which rooms one tap logs in "Your usual", with hand-worked examples.

import { describe, expect, it } from 'vitest'
import { houseWithFloors } from '../test/homes'
import { roomsOfLastDay, roomsOfUsual } from './lastRooms'

const ME = 1
const PARTNER = 2
const VACUUM = 10
const [kitchen, livingRoom, hallway, bathroom, bedroom, office] = houseWithFloors.rooms

const log = (completedAt, rooms, more) => ({
  task: { id: VACUUM },
  user: { id: ME },
  completedAt,
  rooms,
  isWholeHome: false,
  ...more,
})
const lastDay = (logs) => roomsOfLastDay(logs, VACUUM, ME, 'Europe/Oslo')
const ids = (rooms) => rooms?.map(({ id }) => id) ?? null

describe('the rooms of the last day', () => {
  it('are the ones of the newest log, in any order of the logs', () => {
    const logs = [
      log('2026-12-01T10:00:00Z', [bedroom]),
      log('2026-12-08T10:00:00Z', [kitchen, livingRoom]),
    ]
    expect(ids(lastDay(logs))).toEqual([1, 2])
    expect(ids(lastDay(logs.toReversed()))).toEqual([1, 2])
  })

  it('are all rooms of that day, each once, as two floors are two logs', () => {
    const logs = [
      log('2026-12-08T10:00:00Z', [kitchen, livingRoom]),
      log('2026-12-08T10:20:00Z', [bedroom, kitchen]),
    ]
    expect(ids(lastDay(logs))).toEqual([1, 2, 5])
  })

  it('are those of the day of the household, not of UTC', () => {
    // 00:30 and 08:00 on 9 December in Oslo, and 23:30 on the day before.
    const logs = [
      log('2026-12-08T22:30:00Z', [office]),
      log('2026-12-08T23:30:00Z', [kitchen]),
      log('2026-12-09T07:00:00Z', [hallway]),
    ]
    expect(ids(lastDay(logs))).toEqual([1, 3])
  })

  it('are none after the whole home, also with a room next to it, and for a log without rooms', () => {
    const whole = log('2026-12-08T10:00:00Z', houseWithFloors.rooms, { isWholeHome: true })
    expect(lastDay([whole, log('2026-12-08T18:00:00Z', [kitchen])])).toBeNull()
    expect(lastDay([log('2026-12-08T10:00:00Z', [])])).toBeNull()
  })

  it('are none for who never logged it: not the rooms of somebody else, or of another chore', () => {
    const logs = [
      log('2026-12-08T10:00:00Z', [kitchen], { user: { id: PARTNER } }),
      log('2026-12-08T10:00:00Z', [kitchen], { task: { id: 11 } }),
    ]
    expect(lastDay(logs)).toBeNull()
    expect(lastDay([])).toBeNull()
  })
})

describe('one tap in the home of now', () => {
  const vacuum = { id: VACUUM, roomScope: 'home' }
  const without = (...gone) => ({
    ...houseWithFloors,
    isKnown: true,
    rooms: houseWithFloors.rooms.filter((room) => !gone.includes(room)),
  })
  const usual = (rooms, home = without(), task = vacuum) => ids(roomsOfUsual(task, rooms, home))

  it('is for the same rooms, without one that is gone', () => {
    expect(usual([kitchen, bedroom])).toEqual([1, 5])
    expect(usual([kitchen, bedroom], without(bedroom))).toEqual([1])
  })

  it('is for the whole home when all of them are gone, or when they are all rooms', () => {
    expect(usual([bedroom], without(bedroom))).toBeNull()
    expect(usual(houseWithFloors.rooms)).toBeNull()
    expect(usual(null)).toBeNull()
  })

  it('has no room that is new since then', () => {
    const downstairs = [kitchen, livingRoom, hallway, bathroom]
    const pantry = { id: 8, name: 'Pantry', kind: null, floorId: 1, inWholeHome: true }
    const home = { ...without(), rooms: [...houseWithFloors.rooms, pantry] }
    expect(usual(downstairs, home)).toEqual([1, 2, 3, 4])
    // Room by room it was the whole home. The pantry was not in it.
    expect(usual(houseWithFloors.rooms, home)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('is for the rooms of the log while the home loads', () => {
    const loading = { rooms: [], floors: [], isKnown: false }
    expect(usual([kitchen], loading)).toEqual([1])
  })

  it('leaves the question of a chore of one kind of room as it is', () => {
    const toilet = { id: VACUUM, roomScope: 'kind', roomKind: 'bathroom' }
    expect(usual([bathroom], without(), toilet)).toBeNull()
  })
})
