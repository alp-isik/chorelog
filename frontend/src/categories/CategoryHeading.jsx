// The heading of a category: its name, then its picture. The same in the list
// and in edit mode, so the picture keeps its place when edit mode starts.
// Edit mode puts its buttons at the right of it, and moves the focus to it
// (ref, tabIndex). picture: the name of the picked one, or nothing.

import { CategoryArt } from './CategoryArt'

export default function CategoryHeading({ name, picture, ref, tabIndex }) {
  return (
    <h2
      ref={ref}
      tabIndex={tabIndex}
      className="flex min-w-0 flex-1 items-center gap-4 font-marker text-xl font-bold"
    >
      <span className="min-w-0 break-words">{name}</span>
      <CategoryArt name={name} picture={picture} />
    </h2>
  )
}
