// One chore in edit mode: its name, a line about it (detail), the pencil that opens the
// edit form and the box that archives.

import { useSave } from '../api/useSave'
import { ArchiveIcon, PencilIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'

// onArchive runs the API call, and throws when it failed.
export default function EditRow({ task, detail, onEdit, onArchive }) {
  const { error, saving, save } = useSave()

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
          <span className="block text-muted">{detail}</span>
        </span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${task.name}`}
          title="Edit"
          className="button-icon"
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          onClick={() => save(onArchive, `Could not archive ${task.name}.`)}
          aria-disabled={saving}
          aria-label={`Archive ${task.name}`}
          title="Archive"
          className="button-icon"
        >
          <ArchiveIcon />
        </button>
      </div>
      <div className="relative">
        <ErrorMessage text={error?.text} className="mt-2" />
      </div>
    </li>
  )
}
