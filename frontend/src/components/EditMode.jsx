// Edit mode of a list, the same on Chores, on Stats, on the page of a chore and in
// the log sheet: one round pencil at the right end of the row over the list ("Edit
// list"). While it is on, the same button is filled and its pencil is crossed out ("Stop
// editing").

import { PencilIcon, PencilOffIcon } from './icons'

// The row over the list, with the switch at its end. While edit mode is on, it
// stays at the top of the screen, so the switch is never far. It takes the same height
// in both modes, so nothing under it moves. With large text it wraps, and then it does not
// stay: it would cover half of a small screen. The page around it is the @container.
// close: right under the header, with less room around it.
export function EditBar({ editing, close = false, children }) {
  const still = close ? 'mt-1 min-h-11' : 'mt-4 min-h-12'
  const sticky = close ? 'mt-0 -mb-1 min-h-13 py-1' : 'mt-2 -mb-2 min-h-16 py-2'
  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${
        editing
          ? `edit-tools sticky @max-[14rem]:static top-[env(safe-area-inset-top)] z-10 -mx-5 bg-board bg-(image:--grain) px-5 ${sticky}`
          : still
      }`}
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
      className={`button-icon ${editing ? 'button-icon-on' : ''}`}
    >
      {editing ? <PencilOffIcon /> : <PencilIcon />}
    </button>
  )
}
