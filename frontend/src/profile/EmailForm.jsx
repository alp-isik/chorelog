// Your email, and a form to change it. The API asks for the current
// password too, so a phone left logged in can't take over the account.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

// onSaved gets the new email.
export default function EmailForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)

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
    const newEmail = email.trim()
    const saved = await save(async () => {
      await apiRequest('/auth/email', {
        method: 'PATCH',
        body: { email: newEmail, currentPassword: current },
      })
      await refreshUser()
    }, 'Could not save the email.')
    if (saved) {
      close()
      onSaved(newEmail)
    }
  }

  return (
    <div className="mt-4">
      <p className="break-words text-muted">Email: {user.email}</p>
      {open ? (
        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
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
          <ErrorMessage text={error?.text} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
              {saving ? 'Saving…' : 'Save email'}
            </button>
            <button type="button" onClick={close} className="button-outline px-4">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          className="button-outline mt-2 w-full"
        >
          Change email
        </button>
      )}
    </div>
  )
}
