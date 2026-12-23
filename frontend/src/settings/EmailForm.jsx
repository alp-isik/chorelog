// Your email, and a form to change it. The API asks for the current
// password too, so a phone left logged in can't take over the account.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword, checkEmail } from '../auth/accountChecks'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'

// onSaved gets the new email.
export default function EmailForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)
  const emailId = useId()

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

  const check = () => checkEmail(email) ?? checkCurrentPassword(current)

  async function handleSubmit() {
    const newEmail = email.trim()
    const saved = await save(
      async () => {
        await apiRequest('/auth/email', {
          method: 'PATCH',
          body: { email: newEmail, currentPassword: current },
        })
        await refreshUser()
      },
      'Could not save the email.',
      (saveError) => accountProblem(saveError, ['email', 'current']),
    )
    if (saved) {
      close()
      onSaved(newEmail)
    }
  }

  return (
    <div>
      {open ? (
        <Form
          check={check}
          error={error}
          setError={setError}
          onSubmit={handleSubmit}
          className="space-y-4 py-4"
        >
          <p className="break-words text-muted">Email: {user.email}</p>
          <FormField
            label="New email"
            field="email"
            error={error}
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
            field="current"
            error={error}
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <ErrorMessage text={error?.field ? null : error?.text} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
              {saving ? 'Saving…' : 'Save email'}
            </button>
            <button type="button" onClick={close} className="button-outline px-4">
              Cancel
            </button>
          </div>
        </Form>
      ) : (
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          aria-describedby={emailId}
          className="button-row"
        >
          <span className="min-w-0">
            Change email
            <span
              id={emailId}
              aria-hidden="true"
              className="block font-normal break-words text-muted"
            >
              {user.email}
            </span>
          </span>
          <ForwardIcon />
        </button>
      )}
    </div>
  )
}
