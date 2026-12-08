import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AuthLayout from '../components/AuthLayout'
import FormField from '../components/FormField'

export default function RegisterPage() {
  const { register } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSending(true)
    try {
      await register(username.trim(), email, password)
    } catch (registerError) {
      setError(registerError.message)
      setSending(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="font-marker text-3xl font-bold">Make an account</h1>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField
          label="Your name"
          autoComplete="nickname"
          required
          maxLength={30}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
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
        {error && (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="button-primary">
          {sending ? 'Making your account...' : 'Make an account'}
        </button>
      </form>
      <p className="mt-6">
        Have an account?{' '}
        <Link to="/login" className="text-link">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
