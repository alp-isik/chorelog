// The login page: an email and a password, and why a login ended when the app knows it (notice).

import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router'
import { actionError } from '../api/useActionError'
import { useSave } from '../api/useSave'
import PageArt from '../art/PageArt'
import { checkEmail } from '../auth/accountChecks'
import AuthLayout from '../auth/AuthLayout'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import FormField from '../components/FormField'
import PageLink from '../components/PageLink'
import { keepCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'

function checkPassword(password) {
  return password ? null : { field: 'password', text: 'Type your password.' }
}

function loginProblem(error) {
  return error.status === 401 ? { text: 'Wrong email or password.' } : actionError(error)
}

export default function LoginPage() {
  const { login, notice } = useAuth()
  const heading = usePageTitle('Log in')
  const { search } = useLocation()
  // Kept by KeepTyped, never the password.
  const [kept, keep] = useOutletContext()
  const { email } = kept
  const [password, setPassword] = useState('')
  const { error, setError, saving, save } = useSave()

  const check = () => [checkEmail(email), checkPassword(password)].filter(Boolean)

  function handleSubmit() {
    return save(() => login(email, password), 'Could not log in.', loginProblem)
  }

  return (
    <AuthLayout
      heading={heading}
      title="Log in"
      tagline="Welcome back."
      notice={notice}
      art={<PageArt name="pages/login-door" />}
      boardArt="pages/login-door"
      otherPage={{ question: 'New here?', label: 'Make an account', path: '/register' }}
    >
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-4 space-y-4"
      >
        <FormField
          label="Email"
          field="email"
          error={error}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => keep({ ...kept, email: event.target.value })}
        />
        <FormField
          label="Password"
          field="password"
          error={error}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Logging in…' : 'Log in'}
        </button>
      </Form>
      <PageLink to={keepCode('/forgot-password', search)} className="mt-2">
        Forgot your password?
      </PageLink>
    </AuthLayout>
  )
}
