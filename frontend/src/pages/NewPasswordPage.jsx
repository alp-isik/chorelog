// The page of the link in the mail for a forgotten password: /new-password#<token>. It works with a
// login on this phone too: the new one takes its place.

import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { accountProblem, checkNewPassword } from '../auth/accountChecks'
import NewPasswordFields from '../auth/NewPasswordFields'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import AppHeader from '../layout/AppHeader'
import ErrorMessage from '../messages/ErrorMessage'

const LINK_IS_OLD = 410

export default function NewPasswordPage() {
  const token = useLocation().hash.slice(1)
  // Another link in the same tab starts the page anew.
  return <NewPassword key={token} token={token} />
}

function NewPassword({ token }) {
  const { user, resetPassword } = useAuth()
  const navigate = useNavigate()
  const [isOld, setIsOld] = useState(token === '')
  const [newPassword, setNewPassword] = useState({ password: '', again: '' })
  const { error, setError, saving, save } = useSave()
  const heading = usePageTitle(isOld ? 'Old link' : 'Pick a new password')

  // Before the person thinks of a password. No answer: the save tells.
  useEffect(() => {
    if (token) {
      apiRequest('/auth/reset-link', { method: 'POST', body: { token } }).catch((checkError) => {
        setIsOld(checkError.status === LINK_IS_OLD)
      })
    }
  }, [token])

  async function handleSubmit() {
    const saved = await save(
      () => resetPassword(token, newPassword.password),
      'Could not save the password.',
      (saveError) => {
        setIsOld(saveError.status === LINK_IS_OLD)
        return accountProblem(saveError, ['password'])
      },
    )
    if (saved) {
      navigate('/', { replace: true })
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-12">
      <AppHeader />
      <h1 ref={heading} tabIndex={-1} className="mt-4 font-marker text-4xl font-bold break-words">
        {isOld ? 'This link does not work any more' : 'Pick a new password'}
      </h1>
      {isOld ? (
        <div className="mt-5 space-y-4 text-lg">
          <p role="status">
            A link works once, for 30 minutes, and only the newest one. Did you save a new password
            with it already? Then log in with that one.
          </p>
          <Link to="/forgot-password" className="button-primary block text-center">
            Send me a new link
          </Link>
          <Link to="/login" className="button-outline block py-3 text-center">
            {user ? 'Open ChoreLog' : 'Log in'}
          </Link>
        </div>
      ) : (
        <Form
          check={() => checkNewPassword(newPassword)}
          error={error}
          setError={setError}
          onSubmit={handleSubmit}
          className="mt-5 space-y-4"
        >
          <NewPasswordFields newPassword={newPassword} onChange={setNewPassword} error={error} />
          <p className="text-muted">This logs out your other phones.</p>
          <ErrorMessage text={error?.field ? null : error?.text} />
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving ? 'Saving…' : 'Save password'}
          </button>
        </Form>
      )}
    </main>
  )
}
