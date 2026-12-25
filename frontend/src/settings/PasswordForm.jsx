// Change your password: the current one, then the new one twice. The form
// stays closed until "Change password" is tapped. A change logs out the
// other phones.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword, checkNewPassword } from '../auth/accountChecks'
import NewPasswordFields from '../auth/NewPasswordFields'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import PageLink from '../components/PageLink'
import ErrorMessage from '../messages/ErrorMessage'

const NOTHING_TYPED = { password: '', again: '' }

export default function PasswordForm({ onSaved }) {
  const { user, changePassword } = useAuth()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState(NOTHING_TYPED)
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setCurrent('')
      setNewPassword(NOTHING_TYPED)
      setError(null)
    })
    openButton.current?.focus()
  }

  // The first problem as { field, text }, or null.
  const check = () => checkCurrentPassword(current) ?? checkNewPassword(newPassword)

  async function handleSubmit() {
    const saved = await save(
      () => changePassword(current, newPassword.password),
      'Could not change the password.',
      (saveError) => accountProblem(saveError, ['current', 'password']),
    )
    if (saved) {
      close()
      onSaved()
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
          <PageLink to="/forgot-password" state={{ email: user.email, back: '/people/settings' }}>
            Forgot it?
          </PageLink>
          <NewPasswordFields newPassword={newPassword} onChange={setNewPassword} error={error} />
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
