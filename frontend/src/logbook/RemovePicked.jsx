// Under a list of logs in edit mode: one button that removes the picked logs together, and asks once.
// It floats over the end of the list, over the tab bar on a phone. Its room is there as long as
// edit mode is on, so it covers no row when the list ends, and nothing moves with the first pick.
//
// A second try after a lost answer is safe: the API takes a log that is gone already as removed.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import ConfirmStep from '../components/ConfirmStep'
import { TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useTellIfGone } from '../messages/messages'
import { useHome } from '../rooms/useHome'
import { removePickedQuestion } from './logMessages'
import '../components/pick-rows.css'

// picked: the logs with a tick. busy: a log of the list is being moved or removed. onBusy(isBusy):
// the picks must not change while the request runs. onRemoved: after it, with the picked logs.
export default function RemovePicked({ picked, user, busy, onBusy, onRemoved }) {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useActionError()
  const tellIfGone = useTellIfGone()
  const home = useHome()
  const button = useRef(null)

  // The last tick was taken off while the question was open.
  if (picked.length === 0 && (asking || error)) {
    setAsking(false)
    setError(null)
  }

  async function removeAll() {
    if (busy) {
      return
    }
    setError(null)
    onBusy(true)
    try {
      const body = { ids: picked.map((log) => log.id) }
      await apiRequest('/completions/remove', { method: 'POST', body })
      onRemoved(picked)
    } catch (removeError) {
      setError(actionError(removeError))
      const what = picked.length === 1 ? picked[0].task.name : `${picked.length} logs`
      tellIfGone(`Could not remove ${what}.`, removeError)
    }
    onBusy(false)
  }

  function cancel() {
    flushSync(() => {
      setError(null)
      setAsking(false)
    })
    button.current.focus({ preventScroll: true })
  }

  return (
    <div className="picked-bar">
      {picked.length > 0 && !asking && (
        <button
          ref={button}
          type="button"
          onClick={() => setAsking(true)}
          className="button-danger mx-auto flex min-h-11 items-center gap-2 bg-paper px-5"
        >
          <TrashIcon />
          Remove {picked.length}
        </button>
      )}
      {picked.length > 0 && asking && (
        <ConfirmStep confirmLabel="Remove" danger onConfirm={removeAll} onCancel={cancel}>
          {removePickedQuestion(picked, user, home)}
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="picked-error" />
    </div>
  )
}
