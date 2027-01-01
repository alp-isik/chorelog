// A small dot in a person's color, before their name. The line around it has
// the color of the text, so the dot shows on any background.

import { markOf } from './markOf'

export default function PersonDot({ person, members }) {
  return (
    <span
      aria-hidden="true"
      className={`size-3 shrink-0 rounded-full border-2 border-current ${markOf(person, members).fill}`}
    />
  )
}
