// Admin, in edit mode on Chores: the pencil after the name of a floor or a room, which opens its sheet.
// It covers the nearest part around it that is relative, so all of that row is the target.

import { PencilIcon } from '../components/icons'

export default function EditPlaceButton({ name, onEdit, className = '' }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${name}`}
      aria-haspopup="dialog"
      title="Edit"
      className={`button-icon edit-place static after:absolute after:inset-0 after:content-[''] ${className}`}
    >
      <PencilIcon />
    </button>
  )
}
