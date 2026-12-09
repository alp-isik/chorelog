// Change your password: the current one, then the new one twice. The form
// stays closed until "Change password" is tapped. A change logs out the
// other phones.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest, saveToken } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import StatusMessage from '../components/StatusMessage'

const MIN_PASSWORD = 8

export default function PasswordForm() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const openButton = useRef(null)
  const errorId = useId()

  function handleOpen() {
    setDone(false)
    setOpen(true)
  }

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setCurrent('')
      setNewPassword('')
      setAgain('')
      setError(null)
    })
    openButton.current.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    if (newPassword.length < MIN_PASSWORD) {
      setError({
        field: 'new',
        text: `The new password needs at least ${MIN_PASSWORD} characters.`,
      })
      return
    }
    if (newPassword !== again) {
      setError({ field: 'again', text: "The new passwords don't match." })
      return
    }

    setError(null)
    setSending(true)
    try {
      // The server logs out every other phone. This one gets a new token.
      const data = await apiRequest('/auth/password', {
        method: 'PATCH',
        body: { currentPassword: current, newPassword },
      })
      saveToken(data.token)
      close()
      setDone(true)
    } catch (saveError) {
      setError({ text: saveError.message })
    }
    setSending(false)
  }

  return (
    <div className="mt-4">
      {open ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border-2 border-ink bg-paper p-4"
        >
          <FormField
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
            // The form opens after a tap on "Change password", which goes away.
            autoFocus
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <FormField
            label={`New password (at least ${MIN_PASSWORD} characters)`}
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            errorId={error?.field === 'new' ? errorId : undefined}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <FormField
            label="New password again"
            type="password"
            autoComplete="new-password"
            required
            errorId={error?.field === 'again' ? errorId : undefined}
            value={again}
            onChange={(event) => setAgain(event.target.value)}
          />
          <ErrorMessage id={errorId} text={error?.text} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              aria-disabled={sending}
              className="button-outline border-marker bg-marker text-on-marker"
            >
              {sending ? 'Saving…' : 'Save password'}
            </button>
            <button type="button" onClick={close} className="button-outline">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button ref={openButton} type="button" onClick={handleOpen} className="button-outline">
          Change password
        </button>
      )}
      <StatusMessage
        text={done ? 'Password changed. Other phones are logged out.' : null}
        className="mt-2"
      />
    </div>
  )
}
