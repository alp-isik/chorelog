// One chore in edit mode: a box at its left to pick it with others (PickedChores.jsx), its name, a line
// about it (detail), for one that stands under two rooms that it counts for both (sharedRooms), the
// pencil that opens the edit form and the button that archives it. An archived one stays in its place
// with "Bring back" (useArchivedHere).

import { useId, useRef } from 'react'
import { useSave } from '../api/useSave'
import { useNewInView } from '../browser/useNewInView'
import { ArchiveIcon, PencilIcon } from '../components/icons'
import '../components/pick-rows.css'
import ErrorMessage from '../messages/ErrorMessage'

// onArchive and onBringBack run the API call, and throw when it failed. isNew, onShown: see
// useNewInView. onPick(row): a tap on the row or its box. isPicked: the box is ticked.
export default function EditRow({
  chore,
  detail,
  sharedRooms,
  isArchived,
  isPicked,
  onPick,
  onEdit,
  onArchive,
  onBringBack,
  isNew,
  onShown,
}) {
  const { error, saving, save } = useSave()
  const row = useRef(null)
  const name = useRef(null)
  const boxId = useId()
  useNewInView(isNew, name, onShown)

  function changeArchived() {
    if (isArchived) {
      save(onBringBack, `Could not bring back ${chore.name}.`)
    } else {
      save(onArchive, `Could not archive ${chore.name}.`)
    }
  }

  const action = isArchived ? 'Bring back' : 'Archive'
  const Words = isArchived ? 'span' : 'label'

  return (
    <li
      ref={row}
      tabIndex={-1}
      data-pick={isArchived ? undefined : chore.id}
      className={`@container pick-row pick-row-low ${isPicked ? 'row-picked' : ''}`}
    >
      <div className="relative flex flex-wrap items-center justify-end gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3 @max-[16rem]:basis-full">
          <span className="pick-box">
            {!isArchived && (
              <input
                id={boxId}
                type="checkbox"
                checked={isPicked}
                onChange={() => onPick(row.current)}
                aria-label={`Pick ${chore.name}`}
              />
            )}
          </span>
          <Words
            htmlFor={isArchived ? undefined : boxId}
            className={`row-words min-w-0 flex-1 ${isArchived ? '' : 'pick-tap'}`}
          >
            <span
              ref={name}
              tabIndex={-1}
              className="block font-marker text-lg font-bold break-words"
            >
              {chore.name}
            </span>
            <span className="block text-muted">
              <span className="block">{isArchived ? 'Archived' : detail}</span>
              {sharedRooms && <span className="block">{sharedRooms}</span>}
            </span>
          </Words>
        </div>
        {!isArchived && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${chore.name}`}
            title="Edit"
            className="button-icon"
          >
            <PencilIcon />
          </button>
        )}
        {/* One button for both, so it keeps the focus. */}
        <button
          type="button"
          onClick={changeArchived}
          aria-disabled={saving}
          aria-label={`${action} ${chore.name}`}
          title={isArchived ? undefined : action}
          className={isArchived ? 'button-outline' : 'button-icon'}
        >
          {isArchived ? action : <ArchiveIcon />}
        </button>
      </div>
      <div className="relative">
        <ErrorMessage text={error?.text} className="mt-2" />
      </div>
    </li>
  )
}
