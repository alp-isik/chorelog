import { expect, it } from 'vitest'
import {
  isInWholeHome as isInWholeHomeOfApi,
  OTHER_NAMES as API_OTHER_NAMES,
  ROOM_KINDS as API_KINDS,
} from '../../../backend/data/roomKinds'
import { isInWholeHome, isOutside, kindOfName, OTHER_NAMES, ROOM_KINDS } from './roomKinds'

it('knows the kinds of the API, by the same names', () => {
  const names = ROOM_KINDS.map(({ kind, name }) => [kind, name.toLowerCase()])
  expect(Object.fromEntries(names)).toEqual(API_KINDS)
  expect(OTHER_NAMES).toEqual(API_OTHER_NAMES)
})

it('leaves the same rooms out of the whole home as the API', () => {
  const kinds = ROOM_KINDS.map(({ kind, name }) => ({ kind, name }))
  const own = [
    ...['Garden', 'Yard', 'Backyard', 'Front porch', 'Roof terrace', 'Patio', 'Deck', 'Veranda'],
    ...["Nora's garage", 'Shed 2', 'Barn', 'Greenhouse', 'Storage', 'Storage room', 'Wine cellar'],
    ...['Garden room', 'Music room', 'Loft', 'Attic', 'Guest room'],
  ].map((name) => ({ kind: null, name }))
  const rooms = [...kinds, ...own]
  const leftOut = rooms.filter((room) => !isInWholeHome(room))
  expect(leftOut).toEqual(rooms.filter((room) => !isInWholeHomeOfApi(room)))
  expect(leftOut.map(({ name }) => name)).toEqual([
    'Balcony',
    'Basement',
    ...own.slice(0, 15).map(({ name }) => name),
  ])
})

it.each([
  ['Guest toilet', 'bathroom'],
  ['WC 2', 'bathroom'],
  ['Nursery', 'kids-room'],
  ['Kids room', 'kids-room'],
  ['Kids’ room', 'kids-room'],
  ['Guest room', 'bedroom'],
  ["Nora's study", 'office'],
  ['Guest bathroom', 'bathroom'],
  ['Music room', null],
  ['Storage room', null],
  ['Garden', null],
])('knows the kind of a room by the end of its name: %s', (name, kind) => {
  expect(kindOfName(name)).toBe(kind)
})

it('knows which places are outside: nobody mops those', () => {
  const names = ['Back garden', 'Barn', 'Garage 2', 'Balcony', 'Basement', 'Cellar', 'Storage room']
  expect(names.filter(isOutside)).toEqual(['Back garden', 'Barn', 'Garage 2'])
})
