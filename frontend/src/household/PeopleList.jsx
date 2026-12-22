// The other people in the household, each with their color, name and role. "Manage" opens a
// sheet with what the user may do with that person: it shows only for those with something
// to do. The API checks the same rules.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { ROLE_NAMES } from '../auth/roles'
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
          <li
            key={member.id}
            className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 py-2.5 @max-[12rem]:gap-x-1"
          >
            <PersonMark person={member} members={members} className="size-9" />
            {/* With large text, the name has no room beside the mark: it goes under it. */}
            <p className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
              <span className="block font-marker text-lg leading-snug font-bold break-words">
                {member.username}
              </span>
              <span className="block text-sm text-muted">{ROLE_NAMES[member.role]}</span>
            </p>
            {actionsFor(me, member).length > 0 && (
              <button
                type="button"
                onClick={() => setPicked(member)}
                aria-label={`Manage ${member.username}`}
                aria-haspopup="dialog"
                className="button-outline ml-auto min-h-11"
              >
                Manage
              </button>
            )}
          </li>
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
