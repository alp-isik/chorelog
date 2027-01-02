// The other people in the household, each with their color, name and role. A tap anywhere on a
// row opens what the user may do with that person, right under the name, and a second tap
// closes it: the button is the name, and it covers the row. One person is open at a time.
// Where there is nothing to do, the row is only text, with no arrow. For a member that is every
// row: then the list has no lines either, so it does not look like a list of buttons. The API
// checks the same rules.

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ROLE_NAMES } from '../auth/roles'
import { FoldIcon } from '../components/icons'
import { useMessages } from '../messages/messages'
import PersonMark from '../people/PersonMark'
import { ACTIONS, actionsFor } from './memberActions'
import PersonActions from './PersonActions'

// members: [{ id, username, role, color }], everyone from /household. me: the user, who has their
// own card above this list. offToday: the ids of who is off today. focusAfterChange: the heading that takes the focus after a change.
export default function PeopleList({ members, me, offToday, focusAfterChange, onChanged }) {
  // The person who is open, or null.
  const [open, setOpen] = useState(null)
  const { showBriefly } = useMessages()
  const rows = useRef({})
  const others = members.filter((member) => member.id !== me.id)
  const canManageSome = others.some((member) => actionsFor(me, member).length > 0)

  // Without a jump to the top.
  function focusHeading() {
    focusAfterChange.current?.focus({ preventScroll: true })
  }

  // The list came again, and the open person is gone from it.
  const isGone = open !== null && others.every((member) => member.id !== open.id)
  const goneName = isGone ? open.username : null
  useEffect(() => {
    if (goneName !== null) {
      showBriefly(`${goneName} is not in the household any more.`)
    }
  }, [goneName, showBriefly])

  // A new list can take the button away that had the focus.
  const takeUpFocus = useEffectEvent(() => {
    if (open !== null && document.activeElement === document.body) {
      focusHeading()
    }
  })
  useEffect(() => takeUpFocus(), [members, me])

  function toggle(member) {
    const row = rows.current[member.id]
    const top = row.getBoundingClientRect().top
    flushSync(() => setOpen((current) => (current?.id === member.id ? null : member)))
    // Another person who closes above takes room away: this one stays under the finger.
    window.scrollBy(0, row.getBoundingClientRect().top - top)
    row.scrollIntoView({ block: 'nearest' })
  }

  // Closes this person only: after a slow save, another one may be open, with the focus.
  function closeAfterChange(member) {
    const hadFocus = rows.current[member.id]?.contains(document.activeElement)
    flushSync(() => setOpen((current) => (current?.id === member.id ? null : current)))
    if (hadFocus || document.activeElement === document.body) {
      focusHeading()
    }
  }

  // Throws when it failed, and the error shows under the person. Someone who is gone
  // already needs no change: then the API's text says that.
  async function runAction(member, key) {
    const { request, done } = ACTIONS[key]
    const changedMe = key === 'makeOwner'
    let message = done(member.username)
    try {
      await request(member.id)
    } catch (error) {
      if (error.status !== 404) {
        // It may be saved, and only the answer got lost: then the list shows it.
        onChanged({ changedMe, message: null })
        throw error
      }
      message = error.message
    }
    closeAfterChange(member)
    onChanged({ changedMe, message })
  }

  return (
    <ul
      aria-label="At home"
      className={`people-at-home @container mt-1 ${canManageSome ? 'divide-y-2 divide-ink/15' : 'mb-3'}`}
    >
      {others.map((member) => {
        const actions = actionsFor(me, member)
        const isOpen = open?.id === member.id
        return (
          <li
            key={member.id}
            ref={(row) => {
              rows.current[member.id] = row
            }}
          >
            <PersonRow
              member={member}
              members={members}
              isOffToday={offToday.includes(member.id)}
              canManage={actions.length > 0}
              isOpen={isOpen}
              onToggle={() => toggle(member)}
            />
            {isOpen && (
              <PersonActions
                name={member.username}
                actions={actions}
                onAction={(key) => runAction(member, key)}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}

function PersonRow({ member, members, isOffToday, canManage, isOpen, onToggle }) {
  const nameStyle = 'block max-w-full font-marker text-lg leading-snug font-bold break-words'

  return (
    <div className="person-row flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
      <PersonMark person={member} members={members} className="size-9" />
      {/* With large text, the name has no room beside the mark: it goes under it. */}
      <div className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
        {canManage ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={`Manage ${member.username}`}
            aria-expanded={isOpen}
            title={`Manage ${member.username}`}
            className={`${nameStyle} text-left after:absolute after:inset-x-[-12px] after:inset-y-0 focus-visible:outline-none`}
          >
            {member.username}
          </button>
        ) : (
          <p className={nameStyle}>{member.username}</p>
        )}
        <p className="text-sm text-muted">
          {ROLE_NAMES[member.role]}
          {isOffToday && ', off today'}
        </p>
      </div>
      {canManage && (
        <span className="-mr-1 @max-[12rem]:ml-auto">
          <FoldIcon open={isOpen} />
        </span>
      )}
    </div>
  )
}
