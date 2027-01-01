// The title of a card in the list of chores, for a category or a room: its name, then its picture, on a
// band in the color of that picture (--card-tint, in room-cards.css). The same in the list and in edit mode, so the picture keeps its place when edit mode starts.
// Edit mode puts its buttons at the right of it (children), and moves the focus to it
// (ref, tabIndex). picture: the name of the picked one, or nothing. artName: the words that
// find a picture, when they are not the whole name: "kitchen" of "Ground floor kitchen". level: 3
// under the name of a floor.

import { CategoryArt } from './CategoryArt'
import { entryFor } from './categoryLibrary'

export default function CategoryHeading({
  name,
  artName = name,
  picture,
  level = 2,
  ref,
  tabIndex,
  children,
}) {
  const Heading = `h${level}`
  const tint = entryFor(artName, picture)?.tint
  return (
    <div className="card-head" style={tint && { '--card-tint': `var(--room-${tint})` }}>
      <Heading
        ref={ref}
        tabIndex={tabIndex}
        className="card-title flex flex-wrap items-center gap-x-4"
      >
        {/* With large text, the picture goes under the name before a word breaks. */}
        <span className="min-w-0 max-w-max grow basis-[min-content] break-words">{name}</span>
        <CategoryArt name={artName} picture={picture} />
      </Heading>
      {children}
    </div>
  )
}
