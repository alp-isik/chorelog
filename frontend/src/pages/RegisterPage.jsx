// The register page: a name, an email and a password. For someone who came by a join link, the
// household that invites them stands over the form (AuthLayout).

import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router'
import { useSave } from '../api/useSave'
import PageArt from '../art/PageArt'
import { accountProblem, checkNewAccount } from '../auth/accountChecks'
import AuthLayout from '../auth/AuthLayout'
import NewAccountFields from '../auth/NewAccountFields'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import PageLink from '../components/PageLink'
import { keepCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'
import PrivacyLink from '../privacy/PrivacyLink'

export default function RegisterPage() {
  const { register, leftTrial } = useAuth()
  const heading = usePageTitle('Make an account')
  const { search } = useLocation()
  // Kept by KeepTyped: the name and the email, never the password.
  const [kept, keep] = useOutletContext()
  const [password, setPassword] = useState('')
  const { error, setError, saving, save } = useSave()

  const account = { ...kept, password }

  function setAccount({ username, email, password: newPassword }) {
    keep({ username, email })
    setPassword(newPassword)
  }

  function handleSubmit() {
    return save(
      () => register(account.username.trim(), account.email, password),
      'Could not make the account.',
      (registerError) => accountProblem(registerError, ['name', 'email', 'password']),
    )
  }

  return (
    <AuthLayout
      heading={heading}
      title="Make an account"
      tagline="Log the chores you do. The whole household sees the points."
      notice={leftTrial ? 'You ended the trial.' : null}
      art={
        // With large text on a small phone, the words need all the room.
        <div className="w-20 @max-[12rem]:hidden">
          <PageArt name="pages/register-key" />
        </div>
      }
      boardArt="pages/register-key"
      otherPage={{ question: 'Have an account?', label: 'Log in', path: '/login' }}
      last={<PrivacyLink />}
    >
      <Form
        check={() => checkNewAccount(account)}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-3"
      >
        <NewAccountFields
          account={account}
          onChange={setAccount}
          error={error}
          emailTaken={<PageLink to={keepCode('/login', search)}>Log in instead</PageLink>}
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Making your account…' : 'Make an account'}
        </button>
      </Form>
    </AuthLayout>
  )
}
