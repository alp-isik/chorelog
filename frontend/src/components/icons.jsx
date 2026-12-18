// The line icons on the round icon buttons (.button-icon in index.css), in
// the pen of the tab bar icons (BottomNav.jsx): a 24 by 24 grid, a round
// line of 2, no fill. One icon per meaning: the pencil edits in place, the
// gear opens settings, the arrow to the left goes back, two pages copy.

function LineIcon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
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

// The same arrow as the one on the points bar (PointsBar.jsx), turned to the left.
export function BackIcon() {
  return (
    <LineIcon>
      <path d="M15 5 L8 12 L15 19" />
    </LineIcon>
  )
}
