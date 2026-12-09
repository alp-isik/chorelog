// Change your password: the current one, then the new one twice. The form
// stays closed until "Change password" is tapped. A change logs out the
// other phones.

import { useState } from 'react'
import { apiRequest, saveToken } from '../api'
import FormField from '../components/FormField'

const MIN_PASSWORD = 8

export default function PasswordForm() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  function handleOpen() {
    setDone(false)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    setCurrent('')
    setNewPassword('')
    setAgain('')
    setError(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (newPassword.length < MIN_PASSWORD) {
      setError(`The new password needs at least ${MIN_PASSWORD} characters.`)
      return
    }
    if (newPassword !== again) {
      setError("The new passwords don't match.")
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
      setError(saveError.message)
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
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <FormField
            label={`New password (at least ${MIN_PASSWORD} characters)`}
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <FormField
            label="New password again"
            type="password"
            autoComplete="new-password"
            required
            value={again}
            onChange={(event) => setAgain(event.target.value)}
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
              {sending ? 'Saving...' : 'Save password'}
            </button>
            <button type="button" onClick={close} className="button-outline">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={handleOpen} className="button-outline">
          Change password
        </button>
      )}
      {/* Always on the page, so a screen reader reads the text when it comes. */}
      <p role="status" className="mt-2 font-bold empty:hidden">
        {done ? 'Password changed. Other phones are logged out.' : ''}
      </p>
    </div>
  )
}
