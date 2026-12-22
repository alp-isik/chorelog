// Edit mode of a list, the same on Chores, on Stats, on the page of a chore and in
// the log sheet:
// one round pencil at the right end of the row over the list ("Edit list"), and
// "Done" in its place while it is on.

import { PencilIcon } from './icons'

// The row over the list, with the switch at its end. While edit mode is on, it
// stays at the top of the screen, so "Done" is never far. It takes the same height
// in both modes, so nothing under it moves. With large text it wraps.
export function EditBar({ editing, children }) {
  return (
    <div
      className={
        editing
          ? 'edit-tools sticky top-[env(safe-area-inset-top)] z-10 -mx-5 mt-2 -mb-2 flex min-h-16 flex-wrap items-center gap-2 bg-board bg-(image:--grain) px-5 py-2'
          : 'mt-4 flex min-h-12 flex-wrap items-center gap-2'
      }
    >
      {children}
    </div>
  )
}

// small: in a sheet, as high as the round button that it takes the place of.
export function EditSwitch({ ref, editing, onToggle, small = false }) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onToggle}
      aria-label={editing ? undefined : 'Edit list'}
      title={editing ? undefined : 'Edit list'}
      className={
        editing
          ? `button-outline shrink-0 border-marker bg-marker text-on-marker ${small ? 'h-10 px-[12px]' : 'h-12 px-6'}`
          : 'button-icon'
      }
    >
      {editing ? 'Done' : <PencilIcon />}
    </button>
  )
}
