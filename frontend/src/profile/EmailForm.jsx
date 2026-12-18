// Your email, and a form to change it. The API asks for the current
// password too, so a phone left logged in can't take over the account.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { useTellIfGone } from '../messages'

// onSaved gets the new email.
export default function EmailForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const openButton = useRef(null)
  const tellIfGone = useTellIfGone()

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setEmail('')
      setCurrent('')
      setError(null)
    })
    openButton.current?.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    setError(null)
    setSending(true)
    try {
      await apiRequest('/auth/email', {
        method: 'PATCH',
        body: { email: email.trim(), currentPassword: current },
      })
      await refreshUser()
      close()
      onSaved(email.trim())
    } catch (saveError) {
      setError(saveError.message)
      tellIfGone('Could not save the email.', saveError)
    }
    setSending(false)
  }

  return (
    <div className="mt-4">
      <p className="text-muted">Email: {user.email}</p>
      {open ? (
        <form
          onSubmit={handleSubmit}
          className="mt-2 space-y-4 rounded-lg border-2 border-ink bg-paper p-4"
        >
          <FormField
            label="New email"
            type="email"
            autoComplete="email"
            required
            // The form opens after a tap on "Change email", which goes away.
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FormField
            label="Current password"
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <ErrorMessage text={error} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              aria-disabled={sending}
              className="button-outline border-marker bg-marker text-on-marker"
            >
              {sending ? 'Saving…' : 'Save email'}
            </button>
            <button type="button" onClick={close} className="button-outline">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          className="button-outline mt-2"
        >
          Change email
        </button>
      )}
    </div>
  )
}
