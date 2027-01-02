// What stands under the name of a new chore: one line, and the ideas (newChoreIdeas.js), a few at a
// time. A tap fills in the form, and a second tap on the same one brings back what was there. "More
// ideas" shows the next ones in the same place.
//
// The line says "Or pick an idea", or that the list has this name already. It keeps its room, so
// nothing moves while somebody types.

import { useId, useState } from 'react'
import StatusMessage from '../messages/StatusMessage'

const AT_ONCE = 6
// One line, or two where large text needs them.
const LINE = 'col-start-1 row-start-1 line-clamp-1 self-end break-words @max-[17rem]:line-clamp-2'

// ideas: see ideasFor. isLoading: some of them may still go. pickedName: the idea that is in the form,
// or null. onPick gets an idea, or null for a second tap. note, noteId: the words about the typed name,
// or null, and the id for the field to point to.
export default function NameIdeas({ ideas, isLoading, pickedName, onPick, note, noteId }) {
  const id = useId()
  const [start, setStart] = useState(0)
  const hasIdeas = ideas.length > 0
  const hasMore = ideas.length > AT_ONCE
  const hiddenWhileLoading = isLoading ? 'invisible' : ''
  // After the last idea comes the first one again, so the last part is as high as the others.
  const shown = hasMore ? [...ideas, ...ideas].slice(start, start + AT_ONCE - 1) : ideas

  function showMore() {
    const next = start + AT_ONCE - 1
    setStart(next < ideas.length ? next : 0)
  }

  return (
    <div className="@container mt-1">
      <div className="grid min-h-[1lh] @max-[17rem]:min-h-[2lh]">
        {hasIdeas && (
          <p
            id={`${id}-title`}
            className={`text-muted ${LINE} ${note ? 'invisible' : hiddenWhileLoading}`}
          >
            Or pick an idea
          </p>
        )}
        <StatusMessage id={noteId} text={note} className={LINE} />
      </div>
      {hasIdeas && (
        <div
          role="group"
          aria-labelledby={`${id}-title`}
          className={`name-ideas mt-1 ${hiddenWhileLoading}`}
        >
          {shown.map((idea) => (
            <button
              key={idea.name}
              type="button"
              aria-pressed={idea.name === pickedName}
              onClick={() => onPick(idea.name === pickedName ? null : idea)}
              className="name-idea"
            >
              {idea.name}
            </button>
          ))}
          {hasMore && (
            <button type="button" onClick={showMore} className="button-text mx-0">
              More ideas
            </button>
          )}
          {/* The new ones stand before the button, where a screen reader does not go by itself. */}
          <p role="status" className="sr-only">
            {start > 0 && shown.map(({ name }) => name).join(', ')}
          </p>
        </div>
      )}
    </div>
  )
}
