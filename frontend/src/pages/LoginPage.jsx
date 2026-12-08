import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AuthLayout from '../components/AuthLayout'
import FormField from '../components/FormField'

export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSending(true)
    try {
      await login(email, password)
    } catch (loginError) {
      setError(loginError.status === 401 ? 'Wrong email or password.' : loginError.message)
      setSending(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-marker text-3xl font-bold">Log in</h1>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="button-primary">
          {sending ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p className="mt-6">
        New here?{' '}
        <Link to="/register" className="text-link">
          Make an account
        </Link>
      </p>
    </AuthLayout>
  )
}
