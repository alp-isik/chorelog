// Change the name the household sees. "Save" shows only after a change.
// The page gives this form the name as its key, so it starts fresh after a save.

import { useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'

const MAX_USERNAME = 30

export default function UsernameForm() {
  const { user, refreshUser } = useAuth()
  const [username, setUsername] = useState(user.username)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const changed = username.trim() !== user.username

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = username.trim()
    if (!trimmed) {
      setError('Your name needs at least one letter.')
      return
    }

    setError(null)
    setSending(true)
    try {
      await apiRequest('/auth/me', { method: 'PATCH', body: { username: trimmed } })
      await refreshUser()
    } catch (saveError) {
      setError(saveError.message)
    }
    setSending(false)
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormField
            label="Your name"
            required
            maxLength={MAX_USERNAME}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>
        {changed && (
          <button type="submit" disabled={sending} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 font-bold text-danger">
          {error}
        </p>
      )}
    </form>
  )
}
