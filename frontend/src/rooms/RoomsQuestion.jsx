// The top of the page "Which rooms do you have?", which a new home gets once: right after its start,
// or after a trial was kept.

import PageArt from '../art/PageArt'
import { useShowsPoints } from '../points/pointsShown'

export const ROOMS_QUESTION = 'Which rooms do you have?'

// heading: the ref from usePageTitle. isOnBoard: on a wide window, the board beside it has the same
// picture, large (BoardPage).
export default function RoomsQuestion({ heading, isOnBoard = false }) {
  const showPoints = useShowsPoints()

  return (
    <>
      <div className="mt-near flex flex-wrap items-center justify-between gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 basis-40 font-marker text-3xl font-bold break-words"
        >
          {ROOMS_QUESTION}
        </h1>
        <PageArt
          name="pages/start-boxes"
          className={`w-24! shrink-0 ${isOnBoard ? 'wide:hidden!' : ''}`}
        />
      </div>
      <p className="mt-2 text-muted">
        Then you can log a chore for one room, and see who did it.
        {showPoints && ' Chores such as Vacuum then give points for each room.'}
      </p>
    </>
  )
}

// children: what the button says when the home has rooms that stay.
export function SkipRooms({ onSkip, children = 'Skip for now' }) {
  return (
    <div className="mt-2 flex justify-center">
      <button type="button" onClick={onSkip} className="button-text">
        {children}
      </button>
    </div>
  )
}
