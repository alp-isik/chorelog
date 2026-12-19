// One person in the household: their color and letters, their points for the
// picked period, a bar, their role, and a "⋯" button for the actions the user
// may take on them, each with a confirm step. A screen reader reads the place
// of the people on the podium.

import { useRef, useState } from 'react'
import { ROLE_NAMES } from '../auth/roles'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import { MoreIcon } from '../components/icons'
import { markOf } from '../people/markOf'
import PersonMark from '../people/PersonMark'
import { useSave } from '../useSave'
import { ACTIONS } from './memberActions'

const PLACE_NAMES = { 1: '1st place', 2: '2nd place', 3: '3rd place' }

// top: the most points in the list. place: 1 to 3 on the podium. onAction(request,
// changes) runs the API call, and throws when it failed.
export default function MemberRow({
  member,
  members,
  top,
  isMe,
  place,
  actions,
  keepActionsRoom,
  onAction,
}) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const { error, setError, save } = useSave()
  const actionsButton = useRef(null)

  function close() {
    setOpen(false)
    setPicked(null)
    setError(null)
  }

  async function handleConfirm() {
    const { request, done, failed } = ACTIONS[picked]
    const changes = {
      changedMe: picked === 'makeOwner',
      changedList: true,
      message: done(member.username),
    }
    if (await save(() => onAction(() => request(member.id), changes), failed(member.username))) {
      close()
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
