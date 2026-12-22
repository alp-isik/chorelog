// Change the name the household sees. "Save" shows only after a change.
// The page gives this form the name as its key, so it starts fresh after a
// save. onSaved gets the new name: the page moves the focus and says it.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

const MAX_USERNAME = 30

export default function UsernameForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [username, setUsername] = useState(user.username)
  const { error, setError, saving, save } = useSave()
  const errorId = useId()
  const changed = username.trim() !== user.username

  function handleSubmit(event) {
    event.preventDefault()
    const trimmed = username.trim()
    if (!trimmed) {
      setError({ field: 'name', text: 'Your name needs at least one letter.' })
      return
    }

    save(async () => {
      await apiRequest('/auth/me', { method: 'PATCH', body: { username: trimmed } })
      onSaved(trimmed)
      await refreshUser()
    }, `Could not save ${trimmed}.`)
  }

  return (
    <form onSubmit={handleSubmit}>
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
          <button type="submit" aria-disabled={saving} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-2" />
    </form>
  )
}
