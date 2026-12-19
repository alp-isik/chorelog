// The people in the household, highest points first: each with their color and
// letters, their points for the picked period, a bar, their role, and a "⋯" button for the actions the user may take on that person, each with a
// confirm step. The API checks the same rules. A screen reader reads the place
// of the people on the podium.

import { useRef, useState } from 'react'
import { apiRequest } from '../api'
import { podiumPeople } from '../art/podiumPeople'
import { ROLE_NAMES } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { MoreIcon } from '../components/icons'
import { useTellIfGone } from '../messages'
import { markOf } from '../people/markOf'
import PersonMark from '../people/PersonMark'

const PLACE_NAMES = { 1: '1st place', 2: '2nd place', 3: '3rd place' }

const ACTIONS = {
  makeAdmin: {
    label: 'Make admin',
    question: (name) =>
      `Make ${name} an admin? Admins add and change chores, and can remove members.`,
    done: (name) => `${name} is an admin now.`,
    failed: (name) => `Could not make ${name} an admin.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'admin' } }),
  },
  makeMember: {
    label: 'Make member',
    question: (name) => `Make ${name} a member? Members log chores, but can't change them.`,
    done: (name) => `${name} is a member now.`,
    failed: (name) => `Could not make ${name} a member.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'member' } }),
  },
  makeOwner: {
    label: 'Make owner',
    question: (name) =>
      `Hand the household to ${name}? ${name} becomes the owner and you become an admin. Only ${name} can hand it back.`,
    done: (name) => `${name} is the owner now.`,
    failed: (name) => `Could not make ${name} the owner.`,
    request: (id) => apiRequest(`/group/members/${id}/make-owner`, { method: 'POST' }),
  },
  remove: {
    label: 'Remove',
    danger: true,
    question: (name) =>
      `Remove ${name} from the household? Their logs stay, but they leave the points list.`,
    done: (name) => `Removed ${name} from the household.`,
    failed: (name) => `Could not remove ${name}.`,
    request: (id) => apiRequest(`/group/members/${id}`, { method: 'DELETE' }),
  },
}

// Only the owner changes roles. Admins remove members, not other admins.
function actionsFor(me, member) {
  if (member.id === me.id) {
    return []
  }
  if (me.role === 'owner' && member.role === 'member') {
    return ['makeAdmin', 'makeOwner', 'remove']
  }
  if (me.role === 'owner' && member.role === 'admin') {
    return ['makeMember', 'makeOwner', 'remove']
  }
  if (me.role === 'admin' && member.role === 'member') {
    return ['remove']
  }
  return []
}

// members: [{ id, username, role, points }], highest first, from
// /group/points. focusAfterChange: the heading that takes the focus after a
// change.
export default function MemberList({ members, me, focusAfterChange, onChanged }) {
  // 0 when nobody has points yet: then nobody is on top.
  const top = members[0]?.points ?? 0
  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the
  // heading, without a jump to the top. Someone who is gone already needs no
  // change: then the API's text says that. Any other error throws, and the row
  // shows it.
  async function saveRow(request, changes) {
    let { message } = changes
    try {
      await request()
    } catch (error) {
      if (error.status !== 404) {
        // It may be saved, and only the answer got lost: then the list shows it.
        onChanged({ ...changes, message: null })
        throw error
      }
      message = error.message
    }
    focusAfterChange.current?.focus({ preventScroll: true })
    onChanged({ ...changes, message })
  }

  // When any row has a "⋯" button, the others keep its room, so the bars line up.
  const hasActions = members.some((member) => actionsFor(me, member).length > 0)
  const onPodium = podiumPeople(members)

  return (
    <ol aria-label="Points" className="divide-y-2 divide-ink/15">
      {members.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          members={members}
          top={top}
          isMe={member.id === me.id}
          place={onPodium.find((person) => person.id === member.id)?.place}
          actions={actionsFor(me, member)}
          keepActionsRoom={hasActions}
          onAction={saveRow}
        />
      ))}
    </ol>
  )
}

function MemberRow({ member, members, top, isMe, place, actions, keepActionsRoom, onAction }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null)
  const actionsButton = useRef(null)
  const tellIfGone = useTellIfGone()

  function close() {
    setOpen(false)
    setPicked(null)
    setError(null)
  }

  async function handleConfirm() {
    setError(null)
    try {
      await onAction(() => ACTIONS[picked].request(member.id), {
        changedMe: picked === 'makeOwner',
        changedList: true,
        message: ACTIONS[picked].done(member.username),
      })
      close()
    } catch (actionError) {
      setError(actionError.message)
      tellIfGone(ACTIONS[picked].failed(member.username), actionError)
    }
  }

  // The action buttons come back: the focus goes to the "⋯" button.
  function cancelAction() {
    setPicked(null)
    setError(null)
    actionsButton.current.focus()
  }

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <PersonMark person={member} members={members} className="size-8" />
        {place && <span className="sr-only">{PLACE_NAMES[place]}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-lg">
              <span className="min-w-0 font-marker font-bold break-words">
                {member.username}
                {isMe && <span className="font-normal text-muted"> (you)</span>}
              </span>
              {/* A screen reader reads "1st place" already. */}
              {top > 0 && member.points === top && (
                <span
                  aria-hidden={place ? true : undefined}
                  className="-rotate-3 bg-sticky px-2 font-marker text-sm text-on-sticky"
                >
                  Top
                </span>
              )}
              <RoleTag role={member.role} />
            </p>
            <span className="shrink-0 font-bold">{member.points} pts</span>
          </div>
          <div
            aria-hidden="true"
            className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink"
          >
            <div
              className={`h-full ${markOf(member, members).fill}`}
              style={{ width: `${top > 0 ? (member.points / top) * 100 : 0}%` }}
            />
          </div>
        </div>
        {actions.length > 0 ? (
          <button
            ref={actionsButton}
            type="button"
            onClick={() => (open ? close() : setOpen(true))}
            aria-label={`Actions for ${member.username}`}
            aria-expanded={open}
            title="Actions"
            className="button-icon size-11"
          >
            <MoreIcon />
          </button>
        ) : (
          keepActionsRoom && <span aria-hidden="true" className="w-11 shrink-0" />
        )}
      </div>

      {open && !picked && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPicked(key)}
              className={ACTIONS[key].danger ? 'button-danger' : 'button-outline'}
            >
              {ACTIONS[key].label}
            </button>
          ))}
        </div>
      )}
      {picked && (
        <ConfirmStep
          confirmLabel={ACTIONS[picked].label}
          danger={ACTIONS[picked].danger}
          onConfirm={handleConfirm}
          onCancel={cancelAction}
        >
          {ACTIONS[picked].question(member.username)}
        </ConfirmStep>
      )}
      <ErrorMessage text={error} className="mt-2" />
    </li>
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
