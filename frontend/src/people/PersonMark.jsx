// A small square in a person's color with their letters (markOf.js). A
// square, because the round badges on Household are places. The name is in
// the text beside it, so screen readers skip it.

import { markOf } from './markOf'

export default function PersonMark({ person, members, className = 'size-7' }) {
  const { letters, fill, text } = markOf(person, members)
  // Two letters get a smaller size, so they fit the squares of a 320 px phone.
  const size = Array.from(letters).length > 1 ? 'text-xs tracking-tighter' : 'text-sm'
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-sm border-2 border-ink font-marker leading-none font-bold ${size} ${fill} ${text} ${className}`}
    >
      {letters}
    </span>
  )
}
