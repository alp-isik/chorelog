// The names in the log sheet: tiles on its first screen, chips in a kind. A tap logs the
// name. With the arrow it opens the names under it. In edit mode the others have a pencil, and a
// tap opens the small sheet that changes the name.

import { Fragment } from 'react'
import { pointsFor, pointsText } from '../chores/chorePoints'
import { ForwardIcon, PencilIcon } from '../components/icons'
import { useShowsPoints } from '../points/pointsShown'
import { shortDayText } from '../time/time'

export function NameTiles({ options, ...buttonProps }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(8rem,40%)),1fr))] gap-2">
      {options.map((option) => (
        <li key={option.id}>
          <NameButton option={option} className="name-tile" {...buttonProps} />
        </li>
      ))}
    </ul>
  )
}

// children: the chips after them (NewNameChips).
export function NameChips({ options, className, children, ...buttonProps }) {
  return (
    <ul className={`flex flex-wrap gap-x-2 gap-y-1.5 ${className}`}>
      {options.map((option) => (
        <li key={option.id} className="max-w-full">
          <NameButton option={option} className="name-chip" {...buttonProps} />
        </li>
      ))}
      {children}
    </ul>
  )
}

// The dashed chips of what is not on the list yet: the ideas of the app, and the one that opens
// a field for a name of your own (OwnName).
export function NewNameChips({ ideas, busy, onIdea, ownLabel, ownOpen, onOpenOwn }) {
  return (
    <>
      {ideas.map((name) => (
        <li key={name}>
          <button
            type="button"
            onClick={() => onIdea(name)}
            aria-disabled={busy}
            className="name-new"
          >
            {name}
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={onOpenOwn} aria-expanded={ownOpen} className="name-new">
          {ownLabel}
        </button>
      </li>
    </>
  )
}

// usualPoints: what the names here are worth, before the priority. A name shows its
// points only when they differ. opens(option): true for a name with the arrow. The others say
// when they were logged last: no pasta again if it was pasta yesterday.
function NameButton({
  option,
  className,
  chore,
  timeZone,
  usualPoints,
  quantity,
  roomCount,
  editing,
  busy,
  opens,
  onTap,
}) {
  const hasArrow = opens(option)
  const showPoints = useShowsPoints()
  const points =
    !showPoints || option.points === usualPoints
      ? null
      : pointsText(pointsFor(chore, option, quantity, roomCount))
  const lastDay =
    !hasArrow && option.lastLoggedAt ? shortDayText(option.lastLoggedAt, timeZone) : null
  const facts = [points, lastDay].filter(Boolean)
  let label = [option.label, points, lastDay && `last ${lastDay}`].filter(Boolean).join(', ')
  if (hasArrow) {
    label = `${label}, open`
  } else if (editing) {
    label = `Edit ${option.label}`
  }

  return (
    <button
      type="button"
      onClick={() => onTap(option)}
      aria-disabled={busy}
      aria-label={label}
      className={className}
    >
      <span className="min-w-0 break-words">
        {option.label}{' '}
        {facts.map((fact) => (
          <Fragment key={fact}>
            <span className="font-sans text-base/tight font-normal whitespace-nowrap text-muted">
              {fact}
            </span>{' '}
          </Fragment>
        ))}
      </span>
      {hasArrow && (
        <span className="shrink-0">
          <ForwardIcon />
        </span>
      )}
      {editing && !hasArrow && (
        <span className="name-pencil">
          <PencilIcon />
        </span>
      )}
    </button>
  )
}
