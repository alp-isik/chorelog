// "bathroom": the name of a kind of room in a sentence, such as "Which bathroom?".

import { inSentence } from './placeText'
import { ROOM_KINDS } from './roomKinds'

export function roomKindName(key) {
  const kind = ROOM_KINDS.find((room) => room.kind === key)
  return kind ? inSentence(kind.name) : 'room'
}
