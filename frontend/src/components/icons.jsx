// The line icons on the round icon buttons (.button-icon in index.css, and
// UndoButton), in the pen of the tab bar icons (BottomNav.jsx): a 24 by 24
// grid, a round line of 2, no fill. One icon per meaning: the pencil edits
// in place, the gear opens settings, the arrow to the left goes back, two
// pages copy, the box with a lid archives (it can come back), the trash can
// deletes, the cross closes, the calendar picks days, the arrow that turns
// back undoes. The arrow to the right has no circle: it says that a row,
// a note or a button opens a page.

function LineIcon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
    >
      {children}
    </svg>
  )
}

export function PencilIcon() {
  return (
    <LineIcon>
      <path d="M16.2 4.3a2.2 2.2 0 0 1 3.1 3.1L8 18.7l-4.4 1.2 1.2-4.4Z" />
      <path d="M14.3 6.2l3.1 3.1" />
    </LineIcon>
  )
}

export function GearIcon() {
  return (
    <LineIcon>
      {/* 8 teeth around a ring, and the hole. */}
      <path d="M9.9 5.1L10.2 2.7H13.8L14.1 5.1L15.4 5.6L17.3 4.1L19.9 6.7L18.4 8.6L18.9 9.9L21.3 10.2V13.8L18.9 14.1L18.4 15.4L19.9 17.3L17.3 19.9L15.4 18.4L14.1 18.9L13.8 21.3H10.2L9.9 18.9L8.6 18.4L6.7 19.9L4.1 17.3L5.6 15.4L5.1 14.1L2.7 13.8V10.2L5.1 9.9L5.6 8.6L4.1 6.7L6.7 4.1L8.6 5.6Z" />
      <circle cx="12" cy="12" r="3" />
    </LineIcon>
  )
}

// Two pages, one on top of the other: the copy is the page in front.
export function CopyIcon() {
  return (
    <LineIcon>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M9 15H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v3" />
    </LineIcon>
  )
}

// A box with its lid on top and a handle slot: put away, not thrown away.
export function ArchiveIcon() {
  return (
    <LineIcon>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
      <path d="M10 13h4" />
    </LineIcon>
  )
}

export function TrashIcon() {
  return (
    <LineIcon>
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7" />
      <path d="M10 11v6M14 11v6" />
    </LineIcon>
  )
}

export function CloseIcon() {
  return (
    <LineIcon>
      <path d="M6 6l12 12M18 6L6 18" />
    </LineIcon>
  )
}

// A page of a wall calendar with its two rings and a row of days.
export function CalendarIcon() {
  return (
    <LineIcon>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M8 3v4M16 3v4" />
      <path d="M8 14.5h.01M12 14.5h.01M16 14.5h.01" />
    </LineIcon>
  )
}

// An arrow that goes right, turns around and points back to the left.
export function UndoIcon() {
  return (
    <LineIcon>
      <path d="M4 9h10.75a5.25 5.25 0 0 1 0 10.5H9.5" />
      <path d="M8.5 4.5L4 9l4.5 4.5" />
    </LineIcon>
  )
}

export function BackIcon() {
  return (
    <LineIcon>
      <path d="M15 5 L8 12 L15 19" />
    </LineIcon>
  )
}

export function ForwardIcon() {
  return (
    <LineIcon>
      <path d="M9 5 L16 12 L9 19" />
    </LineIcon>
  )
}
