// What the user may do with one person in the household, open under their name in the list: the
// actions, each with a confirm step in the same place.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSave } from '../api/useSave'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon, TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { ACTIONS } from './memberActions'

// name: of the person. actions: keys of ACTIONS. onAction(key) runs the API call and closes
// this part, and throws when it failed.
export default function PersonActions({ name, actions, onAction }) {
  const [picked, setPicked] = useState(null)
  const showPoints = useShowsPoints()
  const { error, setError, save } = useSave()
  const list = useRef(null)
  const hintId = useId()
  // When only the answer got lost, the list shows the change, and there is nothing to confirm.
  const asked = actions.includes(picked) ? picked : null

  // The action buttons come back: the focus goes to the first one.
  function cancelAction() {
    flushSync(() => {
      setPicked(null)
      setError(null)
    })
    list.current.querySelector('button')?.focus()
  }

  function pickAction(key) {
    setError(null)
    setPicked(key)
  }

  return (
    // In line with the name. Not with large text: the words need the room.
    <div className="pb-3 @min-[12rem]:pl-12">
      {!asked && (
        <div ref={list} className="divide-y-2 divide-ink/15">
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => pickAction(key)}
              aria-describedby={`${hintId}-${key}`}
              className={`button-row ${ACTIONS[key].danger ? 'text-danger' : ''}`}
            >
              <span className="min-w-0">
                {ACTIONS[key].label}
                <span
                  id={`${hintId}-${key}`}
                  aria-hidden="true"
                  className="block text-sm font-normal text-muted"
                >
                  {ACTIONS[key].hint}
                </span>
              </span>
              {ACTIONS[key].danger ? <TrashIcon /> : <ForwardIcon />}
            </button>
          ))}
        </div>
      )}
      {asked && (
        <ConfirmStep
          confirmLabel={ACTIONS[asked].label}
          danger={ACTIONS[asked].danger}
          onConfirm={() => save(() => onAction(asked), ACTIONS[asked].failed(name))}
          onCancel={cancelAction}
        >
          {ACTIONS[asked].question(name, showPoints)}
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="mt-3" />
    </div>
  )
}
