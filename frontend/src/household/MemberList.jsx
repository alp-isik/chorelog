// The people in the household, with their roles. The "⋯" button opens
// the actions the user may take on that person, each with a confirm step.
// The API checks the same rules.

import { useRef, useState } from 'react'
import { apiRequest } from '../api'
import { ROLE_NAMES } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'

const ACTIONS = {
  makeAdmin: {
    label: 'Make admin',
    question: (name) =>
      `Make ${name} an admin? Admins add and change chores, and can remove members.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'admin' } }),
  },
  makeMember: {
    label: 'Make member',
    question: (name) => `Make ${name} a member? Members log chores, but can't change them.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'member' } }),
  },
  makeOwner: {
    label: 'Make owner',
    question: (name) =>
      `Hand the household to ${name}? ${name} becomes the owner and you become an admin. Only ${name} can hand it back.`,
    request: (id) => apiRequest(`/group/members/${id}/make-owner`, { method: 'POST' }),
  },
  remove: {
    label: 'Remove',
    danger: true,
    question: (name) =>
      `Remove ${name} from the household? Their logs stay, but they leave the points list.`,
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

export default function MemberList({ members, me, onChanged }) {
  const heading = useRef(null)

  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the heading.
  // A failed request throws: the row shows the error.
  async function saveRow(request, changes) {
    await request()
    heading.current.focus()
    onChanged(changes)
  }

  return (
    <section className="mt-10">
      <h2 ref={heading} tabIndex={-1} className="font-marker text-2xl font-bold">
        People
      </h2>
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {members.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            isMe={member.id === me.id}
            actions={actionsFor(me, member)}
            onAction={saveRow}
          />
        ))}
      </ul>
    </section>
  )
}

function MemberRow({ member, isMe, actions, onAction }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null)
  const actionsButton = useRef(null)

  function close() {
    setOpen(false)
    setPicked(null)
  }

  async function handleConfirm() {
    setError(null)
    try {
      await onAction(() => ACTIONS[picked].request(member.id), {
        changedMe: picked === 'makeOwner',
        changedPoints: picked === 'remove',
      })
      close()
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  // The action buttons come back: the focus goes to the "⋯" button.
  function cancelAction() {
    setPicked(null)
    actionsButton.current.focus()
  }

  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-lg">
          <span className="font-marker font-bold break-words">{member.username}</span>
          {isMe && <span className="text-muted"> (you)</span>}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <RoleTag role={member.role} />
          {actions.length > 0 && (
            <button
              ref={actionsButton}
              type="button"
              onClick={() => (open ? close() : setOpen(true))}
              aria-label={`Actions for ${member.username}`}
              aria-expanded={open}
              className="button-outline size-11 px-0 text-xl leading-none"
            >
              ⋯
            </button>
          )}
        </div>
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
