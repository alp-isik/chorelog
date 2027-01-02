// Every line icon of the app, in one pen: a 24 by 24 grid, a round line of 2 px on the screen, in
// the color of the text. They are on the round icon buttons (.button-icon in styles/buttons.css), in
// the tab bar, and beside a word. Each one has its weight in the middle of its grid, so it stands in
// the middle of a round button.
//
// One icon per meaning:
// - Pencil: edit in place. Gear: open the settings.
// - Arrow to the left: go back. Arrow to the right: a row or a word opens a page, a sheet or a
//   question. It has no circle.
// - Arrow down: open and close a part of the page, or show more of it.
// - Box with a lid: archive, it can come back. Trash can: delete or remove.
// - Cross: close. Three dots: more actions. Two pages: copy. Magnifying glass: search.
// - Plus and minus: change an amount. Plus also adds.
// - Check: log a chore. Small, it says done or picked. Arrow that turns back: undo.
// - Arrow out of a door: log out.
// - Eye: show a password. Crossed out: hide it again.

// size and line: an icon that is not 24 px needs another line to get 2 px on the
// screen.
function LineIcon({
  size = 'size-6',
  line = 'stroke-2',
  fill = 'fill-none',
  className = '',
  children,
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 stroke-current [stroke-linecap:round] [stroke-linejoin:round] ${size} ${line} ${fill} ${className}`}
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

// The pencil of an edit mode that is on: crossed out, because a tap stops it. The
// pencil lies in two parts, with a gap around the slash, so it still reads as a pencil
// and not as a cross.
export function PencilOffIcon() {
  return (
    <LineIcon>
      <path d="M12.6 7.9l3.6-3.6a2.2 2.2 0 0 1 3.1 3.1l-3.6 3.6" />
      <path d="M9.4 11.1l-4.6 4.4-1.2 4.4 4.4-1.2 4.5-4.5" />
      <path d="M4 4l16 16" />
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

// A box that something goes into: put away, not thrown away.
export function ArchiveIcon() {
  return (
    <LineIcon>
      <path d="M3.5 4.5h17v4h-17Z" />
      <path d="M5 8.5v10A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-10" />
      <path d="M12 11.5v5M9.5 14.2l2.5 2.5 2.5-2.5" />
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

// A round glass with its handle to the bottom right.
export function SearchIcon() {
  return (
    <LineIcon>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5l5 5" />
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

// An arrow down: closed. open turns it up.
export function FoldIcon({ open }) {
  return (
    <LineIcon
      className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
    >
      <path d="M5 8.5 L12 15.5 L19 8.5" />
    </LineIcon>
  )
}

export function MoreIcon() {
  return (
    <LineIcon>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </LineIcon>
  )
}

export function PlusIcon() {
  return (
    <LineIcon>
      <path d="M12 5v14M5 12h14" />
    </LineIcon>
  )
}

export function MinusIcon() {
  return (
    <LineIcon>
      <path d="M5 12h14" />
    </LineIcon>
  )
}

// On the button that logs a chore. Its box is a bit higher than the middle, so its weight is
// in the middle of the circle.
export function CheckIcon() {
  return (
    <LineIcon>
      <path d="M4.3 11.6 L9.6 16.9 L19.5 6" />
    </LineIcon>
  )
}

// An arrow that goes out of a door to the right.
export function LogOutIcon() {
  return (
    <LineIcon>
      <path d="M11.3 4h-4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M10.8 12h10.5" />
      <path d="M16.8 7.5l4.5 4.5-4.5 4.5" />
    </LineIcon>
  )
}

// The check, small, for a line of text.
export function TickIcon() {
  return (
    <LineIcon size="size-4" line="stroke-3">
      <path d="M4 13 L9.5 18.5 L20 6" />
    </LineIcon>
  )
}

// It stands between the middle of its edges and the middle of its weight, so it looks centered in a
// round button. In the middle of its edges, the thin right side makes it look too far left.
export function MoonIcon() {
  return (
    <LineIcon fill="fill-sticky">
      <path d="M20.85 11.47A5.9 5.9 0 0 1 12.53 3.15A8.4 8.4 0 1 0 20.85 11.47Z" />
    </LineIcon>
  )
}

export function SunIcon() {
  return (
    <LineIcon fill="fill-sticky">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </LineIcon>
  )
}

// The icons of the tab bar (BottomNav). Their size is in px, so a big text
// setting does not push the last tab off the screen.
const TAB_SIZE = 'size-[24px]'

// A clipboard with a checklist: the chores to tick off.
export function ChoresIcon() {
  return (
    <LineIcon size={TAB_SIZE}>
      <path d="M8.5 4.5 L5.5 4.5 L5.5 20.5 L18.5 20.5 L18.5 4.5 L15.5 4.5" />
      <path d="M9 3 L15 3 L15 6 L9 6 Z" />
      <path d="M8.5 11.5 L10 13 L12.5 10" />
      <path d="M14.5 11.5 L16 11.5" />
      <path d="M8.5 16.5 L16 16.5" />
    </LineIcon>
  )
}

// A podium: everyone's points.
export function PointsIcon() {
  return (
    <LineIcon size={TAB_SIZE}>
      <path d="M3 20.5 L21 20.5" />
      <path d="M4 20.5 L4 13.5 L9 13.5" />
      <path d="M9 20.5 L9 8.5 L15 8.5 L15 20.5" />
      <path d="M15 15.5 L20 15.5 L20 20.5" />
      <path d="M12 11.5 L12 16" />
    </LineIcon>
  )
}

// A line chart that goes up: what was done. Not bars, which would look like the
// podium of Points.
export function StatsIcon() {
  return (
    <LineIcon size={TAB_SIZE}>
      <path d="M4 3.5 L4 20.5 L20.5 20.5" />
      <path d="M7.5 16 L11 11.5 L14 14 L19.5 7" />
    </LineIcon>
  )
}

// Two people, one behind the other: everyone at home.
export function PeopleIcon() {
  return (
    <LineIcon size={TAB_SIZE}>
      <circle cx="9" cy="8.5" r="3.6" />
      <path d="M2.5 19.5 C 3.3 14.8, 14.7 14.8, 15.5 19.5" />
      <path d="M15.4 5.2 A 3.6 3.6 0 0 1 15.4 11.8" />
      <path d="M17.6 15.2 C 19.8 15.8, 21.1 17.3, 21.5 19.5" />
    </LineIcon>
  )
}

export function EyeIcon() {
  return (
    <LineIcon>
      <path d="M2.5 12C4.8 8 8.2 6 12 6s7.2 2 9.5 6c-2.3 4-5.7 6-9.5 6s-7.2-2-9.5-6Z" />
      <circle cx="12" cy="12" r="2.8" />
    </LineIcon>
  )
}

// The eye in two parts, with a gap around the slash, like the crossed out pencil.
export function EyeOffIcon() {
  return (
    <LineIcon>
      <path d="M9.6 6.3A10 10 0 0 1 12 6c3.8 0 7.2 2 9.5 6a16 16 0 0 1-2.6 3.3" />
      <path d="M6.2 7.9A14.5 14.5 0 0 0 2.5 12c2.3 4 5.7 6 9.5 6a10 10 0 0 0 4-0.8" />
      <path d="M4.5 4.5l15 15" />
    </LineIcon>
  )
}
