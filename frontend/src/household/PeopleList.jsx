// The people in the household with their roles. "⋯" opens a sheet with the
// actions the user may take on that person. The API checks the same rules.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { ROLE_NAMES } from '../auth/roles'
import { MoreIcon } from '../components/icons'
import PersonMark from '../people/PersonMark'
import { ACTIONS, actionsFor } from './memberActions'
import PersonSheet from './PersonSheet'

// members: [{ id, username, role, color }], from /group. focusAfterChange: the
// heading that takes the focus after a change.
export default function PeopleList({ members, me, focusAfterChange, onChanged }) {
  // The person whose sheet is open, as they were when it opened, or null.
  const [picked, setPicked] = useState(null)

  // Closes the sheet of this person only: after a slow save, another one may
  // be open.
  function closeSheet(member) {
    flushSync(() => setPicked((current) => (current === member ? null : current)))
    // The row went away while the sheet was open, with the button that had the focus.
    if (document.activeElement === document.body) {
      focusAfterChange.current.focus({ preventScroll: true })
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
      <ul aria-label="People" className="@container mt-1 -mb-2 divide-y-2 divide-ink/15">
        {members.map((member) => (
          <li
            key={member.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 @max-[12rem]:gap-x-1"
          >
            <PersonMark person={member} members={members} className="size-8" />
            {/* With large text, the name has no room beside the mark: it goes under it. */}
            <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-lg @max-[12rem]:order-last @max-[12rem]:basis-full">
              <span className="min-w-0 font-marker font-bold break-words">
                {member.username}
                {member.id === me.id && <span className="font-normal text-muted"> (you)</span>}
              </span>
              <RoleTag role={member.role} />
            </p>
            {actionsFor(me, member).length > 0 && (
              <button
                type="button"
                onClick={() => setPicked(member)}
                aria-label={`Actions for ${member.username}`}
                title="Actions"
                className="button-icon ml-auto size-11"
              >
                <MoreIcon />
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

function RoleTag({ role }) {
  if (role === 'owner') {
    return (
      <span className="rounded-full border-2 border-marker bg-marker px-2.5 py-0.5 text-sm font-bold text-on-marker">
        {ROLE_NAMES.owner}
      </span>
    )
  }
  if (role === 'admin') {
    return (
      <span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-bold">
        {ROLE_NAMES.admin}
      </span>
    )
  }
  return <span className="text-sm text-muted">{ROLE_NAMES.member}</span>
}
