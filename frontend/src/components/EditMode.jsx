// Edit mode of a list, the same on Chores, on Stats, on the page of a chore and in
// the log sheet: one round pencil at the right end of the row over the list ("Edit
// list"). While it is on, the same button is filled and its pencil is crossed out ("Stop
// editing").

import { PencilIcon, PencilOffIcon } from './icons'

// The row over the list, with the switch at its end. While edit mode is on, it
// stays at the top of the screen, so the switch is never far. It takes the same height
// in both modes, so nothing under it moves. With large text it wraps, and then it does not
// stay: it would cover half of a small screen. The page around it is the @container.
export function EditBar({ editing, children }) {
  return (
    <div
      className={
        editing
          ? 'edit-tools sticky @max-[14rem]:static top-[env(safe-area-inset-top)] z-10 -mx-5 mt-2 -mb-2 flex min-h-16 flex-wrap items-center gap-2 bg-board bg-(image:--grain) px-5 py-2'
          : 'mt-4 flex min-h-12 flex-wrap items-center gap-2'
      }
    >
      {children}
    </div>
  )
}

export function EditSwitch({ ref, editing, onToggle }) {
  const name = editing ? 'Stop editing' : 'Edit list'
  return (
    <button
      ref={ref}
      type="button"
      onClick={onToggle}
      aria-label={name}
      title={name}
      className={`button-icon ${editing ? 'border-marker bg-marker text-on-marker' : ''}`}
    >
      {editing ? <PencilOffIcon /> : <PencilIcon />}
    </button>
  )
}
