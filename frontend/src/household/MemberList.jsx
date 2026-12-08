// The people in the household, with their roles. The "⋯" button opens
// the actions the user may take on that person, each with a confirm step.
// The API checks the same rules.

import { useState } from 'react'
import { apiRequest } from '../api'
import ConfirmStep from './ConfirmStep'

const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', member: 'Member' }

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
  return (
    <section className="mt-10">
      <h2 className="font-marker text-2xl font-bold">People</h2>
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {members.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            isMe={member.id === me.id}
            actions={actionsFor(me, member)}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </section>
  )
}

function MemberRow({ member, isMe, actions, onChanged }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null)

  function close() {
    setOpen(false)
    setPicked(null)
  }

  async function handleConfirm() {
    setError(null)
    try {
      await ACTIONS[picked].request(member.id)
      close()
      await onChanged({ changedMe: picked === 'makeOwner' })
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-lg">
          <span className="font-bold break-words">{member.username}</span>
          {isMe && <span className="text-muted"> (you)</span>}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <RoleTag role={member.role} />
          {actions.length > 0 && (
            <button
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
              className={
                ACTIONS[key].danger ? 'button-outline border-danger text-danger' : 'button-outline'
              }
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
          onCancel={() => setPicked(null)}
        >
          {ACTIONS[picked].question(member.username)}
        </ConfirmStep>
      )}
      {error && (
        <p role="alert" className="mt-2 font-bold text-danger">
          {error}
        </p>
      )}
    </li>
  )
}

function RoleTag({ role }) {
  if (role === 'owner') {
    return (
      <span className="rounded-full bg-marker px-2.5 py-0.5 text-sm font-bold text-on-marker">
        {ROLE_NAMES.owner}
      </span>
    )
  }
  if (role === 'admin') {
    return (
      <span className="rounded-full border-2 border-ink px-2.5 text-sm font-bold">
        {ROLE_NAMES.admin}
      </span>
    )
  }
  return <span className="text-sm text-muted">{ROLE_NAMES.member}</span>
}
