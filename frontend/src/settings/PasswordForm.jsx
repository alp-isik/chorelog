// Change your password: the current one, then the new one twice. The form
// stays closed until "Change password" is tapped. A change logs out the
// other phones.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest, saveToken } from '../api/request'
import { useSave } from '../api/useSave'
import { checkCurrentPassword, MIN_PASSWORD } from '../auth/accountChecks'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'

export default function PasswordForm({ onSaved }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [again, setAgain] = useState('')
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setCurrent('')
      setNewPassword('')
      setAgain('')
      setError(null)
    })
    openButton.current?.focus()
  }

  // The first problem as { field, text }, or null.
  function checkFields() {
    const problem = checkCurrentPassword(current)
    if (problem) {
      return problem
    }
    if (newPassword.length < MIN_PASSWORD) {
      return {
        field: 'new',
        text: `The new password needs at least ${MIN_PASSWORD} characters.`,
      }
    }
    if (newPassword !== again) {
      return { field: 'again', text: "The new passwords don't match." }
    }
    return null
  }

  async function handleSubmit() {
    const problem = checkFields()
    if (problem) {
      setError(problem)
      return
    }

    const saved = await save(async () => {
      // The server logs out every other phone. This one gets a new token.
      const data = await apiRequest('/auth/password', {
        method: 'PATCH',
        body: { currentPassword: current, newPassword },
      })
      saveToken(data.token)
    }, 'Could not change the password.')
    if (saved) {
      close()
      onSaved()
    }
  }

  return (
    <div>
      {open ? (
        <Form onSubmit={handleSubmit} className="space-y-4 py-4">
          <FormField
            label="Current password"
            field="current"
            error={error}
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
            field="new"
            error={error}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <FormField
            label="New password again"
            type="password"
            autoComplete="new-password"
            required
            field="again"
            error={error}
            value={again}
            onChange={(event) => setAgain(event.target.value)}
          />
          <ErrorMessage text={error?.field ? null : error?.text} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
              {saving ? 'Saving…' : 'Save password'}
            </button>
            <button type="button" onClick={close} className="button-outline px-4">
              Cancel
            </button>
          </div>
        </Form>
      ) : (
        <button ref={openButton} type="button" onClick={() => setOpen(true)} className="button-row">
          Change password
          <ForwardIcon />
        </button>
      )}
    </div>
  )
}
