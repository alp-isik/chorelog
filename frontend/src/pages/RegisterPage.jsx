import { useId, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router'
import PageArt from '../art/PageArt'
import AuthLayout from '../auth/AuthLayout'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import FormField from '../components/FormField'
import { keepCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'

export default function RegisterPage() {
  const { register } = useAuth()
  const heading = usePageTitle('Make an account')
  const { search } = useLocation()
  // Kept by RequireGuest.
  const [{ username, email }, setNewAccount] = useOutletContext()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const trimmed = username.trim()
    if (!trimmed) {
      setError({ field: 'name', text: 'Your name needs at least one letter.' })
      return
    }
    setError(null)
    setSending(true)
    try {
      await register(trimmed, email, password)
    } catch (registerError) {
      setError({ text: registerError.message })
      setSending(false)
    }
  }

  return (
    <AuthLayout art={<PageArt name="pages/register-key" className="mx-auto" />}>
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Make an account
      </h1>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField
          label="Your name"
          autoComplete="nickname"
          required
          maxLength={30}
          errorId={error?.field === 'name' ? errorId : undefined}
          value={username}
          onChange={(event) =>
            setNewAccount((current) => ({ ...current, username: event.target.value }))
          }
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) =>
            setNewAccount((current) => ({ ...current, email: event.target.value }))
          }
        />
        <FormField
          label="Password (at least 8 characters)"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Making your account…' : 'Make an account'}
        </button>
      </form>
      <div className="mt-8">
        <p className="text-center text-muted">Have an account?</p>
        <Link
          to={keepCode('/login', search)}
          className="button-outline mt-2 block py-3 text-center"
        >
          Log in
        </Link>
      </div>
    </AuthLayout>
  )
}
