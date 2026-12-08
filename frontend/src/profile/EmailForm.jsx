// Your email, and a form to change it. The API asks for the current
// password too, so a phone left logged in can't take over the account.

import { useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'

export default function EmailForm() {
  const { user, refreshUser } = useAuth()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  function close() {
    setOpen(false)
    setEmail('')
    setCurrent('')
    setError(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSending(true)
    try {
      await apiRequest('/auth/email', {
        method: 'PATCH',
        body: { email: email.trim(), currentPassword: current },
      })
      await refreshUser()
      close()
    } catch (saveError) {
      setError(saveError.message)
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
          {error && (
            <p role="alert" className="font-bold text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={sending}
              className="button-outline border-marker bg-marker text-on-marker"
            >
              {sending ? 'Saving...' : 'Save email'}
            </button>
            <button type="button" onClick={close} className="button-outline">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="button-outline mt-2">
          Change email
        </button>
      )}
    </div>
  )
}
