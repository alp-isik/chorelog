import { useId, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { actionError, useActionError } from '../api/useActionError'
import PageArt from '../art/PageArt'
import { checkEmail } from '../auth/accountChecks'
import AuthLayout from '../auth/AuthLayout'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import FormField from '../components/FormField'
import PageLink from '../components/PageLink'
import { codeInSearch, keepCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'
import TryIt from '../trial/TryIt'

function checkPassword(password) {
  return password ? null : { field: 'password', text: 'Type your password.' }
}

export default function LoginPage() {
  const { login, notice } = useAuth()
  const heading = usePageTitle('Log in')
  const { search } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useActionError()
  const [sending, setSending] = useState(false)
  const noticeId = useId()

  const check = () => checkEmail(email) ?? checkPassword(password)

  async function handleSubmit() {
    if (sending) {
      return
    }
    setError(null)
    setSending(true)
    try {
      await login(email, password)
    } catch (loginError) {
      const isWrong = loginError.status === 401
      setError(isWrong ? { text: 'Wrong email or password.' } : actionError(loginError))
      setSending(false)
    }
  }

  return (
    <AuthLayout art={<PageArt name="pages/login-door" className="mx-auto" />}>
      {/* The focus goes to the h1, so a screen reader reads the notice with it. */}
      <h1
        ref={heading}
        tabIndex={-1}
        aria-describedby={notice ? noticeId : undefined}
        className="font-marker text-4xl font-bold"
      >
        Log in
      </h1>
      {notice && (
        <p id={noticeId} className="mt-2 text-lg font-bold">
          {notice}
        </p>
      )}
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-5 space-y-4"
      >
        <FormField
          label="Email"
          field="email"
          error={error}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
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
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Logging in…' : 'Log in'}
        </button>
      </Form>
      <PageLink to={keepCode('/forgot-password', search)} state={{ email }} className="mt-3">
        Forgot your password?
      </PageLink>
      <div className="mt-8">
        <p className="text-center text-muted">New here?</p>
        <Link
          to={keepCode('/register', search)}
          className="button-outline mt-2 block py-3 text-center"
        >
          Make an account
        </Link>
        {/* Not for someone with an invite: they came to join a real household. */}
        {!codeInSearch(search) && <TryIt />}
      </div>
    </AuthLayout>
  )
}
