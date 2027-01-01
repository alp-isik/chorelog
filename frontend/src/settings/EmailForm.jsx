// "Change email", and the form that it opens. The API asks for the current password too, so a phone
// left logged in can't take over the account.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword, checkEmail } from '../auth/accountChecks'
import { useAuth } from '../auth/useAuth'
import { useOnLeave } from '../browser/useOnLeave'
import CancelButton from '../components/CancelButton'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'

export default function EmailForm({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const { showBriefly } = useMessages()
  const emailId = useId()
  const { isOpen, open, close, openButton } = useOpenPart(() => {
    setEmail('')
    setCurrent('')
    setError(null)
  })

  // The API needs the password, so what is typed can't be saved on the way out.
  useOnLeave(() => {
    if (email && !saving) {
      showBriefly('Your email is not changed.')
    }
  })

  const check = () =>
    [checkEmail(email, 'Type your new email.'), checkCurrentPassword(current)].filter(Boolean)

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
      onSaved()
    }
  }

  return (
    <div>
      {isOpen ? (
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
            <CancelButton onCancel={close} saving={saving} />
          </div>
        </Form>
      ) : (
        <button
          ref={openButton}
          type="button"
          onClick={open}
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
