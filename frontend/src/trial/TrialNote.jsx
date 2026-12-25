// The note over every page of a trial: that the people are invented, when it is deleted, and the
// way to an account. An account starts empty, so the trial ends first, after a question.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from '../components/ConfirmStep'
import { ForwardIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useToday } from '../time/useToday'
import { trialEndText } from './trialEnd'

export default function TrialNote() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const todayKey = useToday(user.group.timeZone)
  const [confirming, setConfirming] = useState(false)
  const { error, setError, save } = useSave()
  const accountButton = useRef(null)

  async function handleEnd() {
    const ended = await save(logout, 'Could not end the trial.')
    if (ended) {
      navigate('/register')
    }
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancel() {
    flushSync(() => {
      setConfirming(false)
      setError(null)
    })
    accountButton.current.focus()
  }

  return (
    <aside aria-label="Trial" className="mx-auto w-full max-w-md px-5 pt-3">
      <div className="rounded-sm bg-sticky px-[16px] pt-2 pb-1 text-on-sticky">
        <p>
          <strong>This is a trial.</strong> The people are invented, and all of it is deleted{' '}
          {trialEndText(user.group, todayKey)}.
        </p>
        {!confirming && (
          <button
            ref={accountButton}
            type="button"
            onClick={() => setConfirming(true)}
            className="button-text focus-visible:outline-on-sticky"
          >
            Make an account
            <ForwardIcon />
          </button>
        )}
      </div>
      {confirming && (
        <ConfirmStep confirmLabel="End the trial" onConfirm={handleEnd} onCancel={cancel}>
          End the trial and make an account? You can&apos;t come back to this household. Yours
          starts empty.
        </ConfirmStep>
      )}
      <ErrorMessage text={error?.text} className="mt-2" />
    </aside>
  )
}
