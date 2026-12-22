// The sheet of one person in the household: the actions the user may take on
// them, each with a confirm step.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSave } from '../api/useSave'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon, TrashIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { ACTIONS } from './memberActions'

// actions: keys of ACTIONS. onAction(key) runs the API call and closes the
// sheet, and throws when it failed.
export default function PersonSheet({ member, actions, onAction, onClose }) {
  const [picked, setPicked] = useState(null)
  const { error, setError, save } = useSave()
  const list = useRef(null)

  // The action buttons come back: the focus goes to the first one.
  function cancelAction() {
    flushSync(() => {
      setPicked(null)
      setError(null)
    })
    list.current.querySelector('button')?.focus()
  }

  return (
    <Sheet title={member.username} onClose={onClose}>
      {!picked && (
        <div ref={list} className="mt-2 divide-y-2 divide-ink/15">
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPicked(key)}
              className={`button-row ${ACTIONS[key].danger ? 'text-danger' : ''}`}
            >
              {ACTIONS[key].label}
              {ACTIONS[key].danger ? <TrashIcon /> : <ForwardIcon />}
            </button>
          ))}
        </div>
      )}
      {picked && (
        <ConfirmStep
          confirmLabel={ACTIONS[picked].label}
          danger={ACTIONS[picked].danger}
          onConfirm={() => save(() => onAction(picked), ACTIONS[picked].failed(member.username))}
          onCancel={cancelAction}
        >
          {ACTIONS[picked].question(member.username)}
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </Sheet>
  )
}
