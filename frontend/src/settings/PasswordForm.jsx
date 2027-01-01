// "Change password", and the form that it opens: the current one, then the new one twice. A change
// logs out the other phones.

import { useState } from 'react'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword, checkNewPassword } from '../auth/accountChecks'
import NewPasswordFields from '../auth/NewPasswordFields'
import { useAuth } from '../auth/useAuth'
import { useOnLeave } from '../browser/useOnLeave'
import CancelButton from '../components/CancelButton'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import PageLink from '../components/PageLink'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'

const NOTHING_TYPED = { password: '', again: '' }

export default function PasswordForm({ onSaved }) {
  const { user, changePassword } = useAuth()
  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState(NOTHING_TYPED)
  const { error, setError, saving, save } = useSave()
  const { showBriefly } = useMessages()
  const { isOpen, open, close, openButton } = useOpenPart(() => {
    setCurrent('')
    setNewPassword(NOTHING_TYPED)
    setError(null)
  })

  // A password half typed is never saved on the way out.
  useOnLeave(() => {
    if (newPassword.password && !saving) {
      showBriefly('Your password is not changed.')
    }
  })

  const check = () => [checkCurrentPassword(current) ?? [], checkNewPassword(newPassword)].flat()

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
      {isOpen ? (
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
            <CancelButton onCancel={close} saving={saving} />
          </div>
        </Form>
      ) : (
        <button ref={openButton} type="button" onClick={open} className="button-row">
          Change password
          <ForwardIcon />
        </button>
      )}
    </div>
  )
}
