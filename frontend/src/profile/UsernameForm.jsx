// Change the name the household sees. "Save" shows only after a change.
// The page gives this form the name as its key, so it starts fresh after a
// save. onSaved gets the new name: the page moves the focus and says it.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { useTellIfGone } from '../messages'

const MAX_USERNAME = 30

export default function UsernameForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [username, setUsername] = useState(user.username)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const tellIfGone = useTellIfGone()
  const changed = username.trim() !== user.username

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const trimmed = username.trim()
    if (!trimmed) {
      setError({ field: 'name', text: 'Your name needs at least one letter.' })
      return
    }

    setError(null)
    setSending(true)
    try {
      await apiRequest('/auth/me', { method: 'PATCH', body: { username: trimmed } })
      onSaved(trimmed)
      await refreshUser()
    } catch (saveError) {
      setError({ text: saveError.message })
      tellIfGone(`Could not save ${trimmed}.`, saveError)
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
            errorId={error?.field === 'name' ? errorId : undefined}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>
        {changed && (
          <button type="submit" aria-disabled={sending} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-2" />
    </form>
  )
}
