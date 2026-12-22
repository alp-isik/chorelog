// The other people in the household, each with their color, name and role. A tap anywhere on a
// row opens a sheet with what the user may do with that person: the button is the name, and
// it covers the row. Where there is nothing to do, the row is only text, with no arrow. The
// API checks the same rules.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { ROLE_NAMES } from '../auth/roles'
import { ForwardIcon } from '../components/icons'
import PersonMark from '../people/PersonMark'
import { ACTIONS, actionsFor } from './memberActions'
import PersonSheet from './PersonSheet'

// members: [{ id, username, role, color }], everyone from /group. me: the user, who has their
// own card above this list. focusAfterChange: the heading that takes the focus after a change.
export default function PeopleList({ members, me, focusAfterChange, onChanged }) {
  // The person whose sheet is open, as they were when it opened, or null.
  const [picked, setPicked] = useState(null)
  const others = members.filter((member) => member.id !== me.id)

  // Closes the sheet of this person only: after a slow save, another one may
  // be open.
  function closeSheet(member) {
    flushSync(() => setPicked((current) => (current === member ? null : current)))
    // The row went away while the sheet was open, with the button that had the focus.
    if (document.activeElement === document.body) {
      focusAfterChange.current?.focus({ preventScroll: true })
    }
  }

  // Throws when it failed, and the sheet shows the error. Someone who is gone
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
    closeSheet(member)
    // A change can take the row away, with its button: the focus moves to the
    // heading, without a jump to the top.
    focusAfterChange.current?.focus({ preventScroll: true })
    onChanged({ changedMe, message })
  }

  return (
    <>
      <ul aria-label="At home" className="@container mt-1 divide-y-2 divide-ink/15">
        {others.map((member) => (
          <PersonRow
            key={member.id}
            member={member}
            members={members}
            canManage={actionsFor(me, member).length > 0}
            onOpen={() => setPicked(member)}
          />
        ))}
      </ul>
      {picked && (
        <PersonSheet
          member={picked}
          actions={actionsFor(me, picked)}
          onAction={(key) => runAction(picked, key)}
          onClose={() => closeSheet(picked)}
        />
      )}
    </>
  )
}

function PersonRow({ member, members, canManage, onOpen }) {
  const nameStyle = 'block max-w-full font-marker text-lg leading-snug font-bold break-words'

  return (
    <li className="relative flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 py-2.5 has-[button:focus-visible]:outline-3 has-[button:focus-visible]:outline-marker has-[button:hover]:bg-ink/5">
      <PersonMark person={member} members={members} className="size-9" />
      {/* With large text, the name has no room beside the mark: it goes under it. */}
      <div className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
        {canManage ? (
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Manage ${member.username}`}
            aria-haspopup="dialog"
            title={`Manage ${member.username}`}
            className={`${nameStyle} text-left after:absolute after:inset-0 focus-visible:outline-none`}
          >
            {member.username}
          </button>
        ) : (
          <p className={nameStyle}>{member.username}</p>
        )}
        <p className="text-sm text-muted">{ROLE_NAMES[member.role]}</p>
      </div>
      {canManage && (
        <span className="-mr-1 @max-[12rem]:ml-auto">
          <ForwardIcon />
        </span>
      )}
    </li>
  )
}
