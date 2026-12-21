// The heading of a category: its name, then its picture. The same in the list
// and in edit mode, so the picture keeps its place when edit mode starts.
// Edit mode puts its buttons at the right of it, and moves the focus to it
// (ref, tabIndex). pictures: the household's category pictures (useCategoryPictures).

import { CategoryArt } from './ChoreArt'

export default function CategoryHeading({ name, pictures, ref, tabIndex }) {
  return (
    <h2
      ref={ref}
      tabIndex={tabIndex}
      className="flex min-w-0 flex-1 items-center gap-4 font-marker text-xl font-bold"
    >
      <span className="min-w-0 break-words">{name}</span>
      <CategoryArt name={name} pictures={pictures} />
    </h2>
  )
}
