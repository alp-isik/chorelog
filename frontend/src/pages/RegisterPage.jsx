import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router'
import { useActionError } from '../api/useActionError'
import PageArt from '../art/PageArt'
import { accountProblem, checkEmail, MIN_PASSWORD } from '../auth/accountChecks'
import AuthLayout from '../auth/AuthLayout'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import FormField from '../components/FormField'
import PageLink from '../components/PageLink'
import { codeInSearch, keepCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'
import TryIt from '../trial/TryIt'

function checkName(name) {
  return name.trim() ? null : { field: 'name', text: 'Your name needs at least one letter.' }
}

function checkNewPassword(password) {
  if (password.length < MIN_PASSWORD) {
    return {
      field: 'password',
      text: `The password needs at least ${MIN_PASSWORD} characters.`,
    }
  }
  return null
}

export default function RegisterPage() {
  const { register } = useAuth()
  const heading = usePageTitle('Make an account')
  const { search } = useLocation()
  // They came to join a real household.
  const isInvited = Boolean(codeInSearch(search))
  // Kept by RequireGuest.
  const [{ username, email }, setNewAccount] = useOutletContext()
  const [password, setPassword] = useState('')
  const [error, setError] = useActionError()
  const [sending, setSending] = useState(false)

  const check = () => checkName(username) ?? checkEmail(email) ?? checkNewPassword(password)

  async function handleSubmit() {
    if (sending) {
      return
    }
    setError(null)
    setSending(true)
    try {
      await register(username.trim(), email, password)
    } catch (registerError) {
      setError(accountProblem(registerError, ['name', 'email', 'password']))
      setSending(false)
    }
  }

  return (
    <AuthLayout
      art={<PageArt name="pages/register-key" className="mx-auto" />}
      underLine={
        // At the top: under the form, someone with a new phone would not see it.
        <>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-lg">
            Have an account?
            <PageLink to={keepCode('/login', search)}>Log in</PageLink>
          </p>
          {!isInvited && <TryIt />}
        </>
      }
    >
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Make an account
      </h1>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-5 space-y-4"
      >
        <FormField
          label="Your name"
          autoComplete="nickname"
          required
          maxLength={30}
          field="name"
          error={error}
          value={username}
          onChange={(event) =>
            setNewAccount((current) => ({ ...current, username: event.target.value }))
          }
        />
        <FormField
          label="Email"
          field="email"
          error={error}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) =>
            setNewAccount((current) => ({ ...current, email: event.target.value }))
          }
        />
        <FormField
          label={`Password (at least ${MIN_PASSWORD} characters)`}
          field="password"
          error={error}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Making your account…' : 'Make an account'}
        </button>
      </Form>
      {/* In a new tab, so nothing typed here is lost. */}
      <PageLink to="/privacy" target="_blank" className="mt-3">
        What ChoreLog stores about you
      </PageLink>
    </AuthLayout>
  )
}
