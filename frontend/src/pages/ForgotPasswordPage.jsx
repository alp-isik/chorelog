// "Forgot your password?": asks for a mail with a link to a new one. It never says if the email has
// an account, as the API does not tell. From the login page, and from the settings for a person who
// is logged in and forgot it.

import { useState } from 'react'
import { useLocation } from 'react-router'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { checkEmail } from '../auth/accountChecks'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { keepCode } from '../invite/joinLink'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import ErrorMessage from '../messages/ErrorMessage'

export default function ForgotPasswordPage() {
  const { user } = useAuth()
  const { search, state } = useLocation()
  // Typed on the page before.
  const [email, setEmail] = useState(state?.email ?? '')
  const [isSent, setIsSent] = useState(false)
  const heading = usePageTitle('Forgot your password?')
  const { error, setError, saving, save } = useSave()

  async function handleSubmit() {
    const worked = await save(
      () => apiRequest('/auth/forgot-password', { method: 'POST', body: { email } }),
      'Could not send a link.',
    )
    if (worked) {
      setIsSent(true)
      heading.current.focus()
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-12">
      <AppHeader />
      <PageHeading heading={heading} back={user ? '/people/settings' : keepCode('/login', search)}>
        {isSent ? 'Look in your mail' : 'Forgot your password?'}
      </PageHeading>
      {isSent ? (
        <div className="mt-5 space-y-4 text-lg">
          <p>
            If <strong className="break-words">{email.trim()}</strong> has an account, a mail with a
            link is on its way. The link works once, for 30 minutes.
          </p>
          <p>No mail after a few minutes? Look in the spam, and check the email above.</p>
          <button
            type="button"
            onClick={() => setIsSent(false)}
            className="button-outline w-full py-3"
          >
            Ask again
          </button>
        </div>
      ) : (
        <>
          <p className="mt-5 text-lg">
            Type the email of your account. You get a mail with a link to pick a new password.
          </p>
          <Form
            check={() => checkEmail(email)}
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
            <ErrorMessage text={error?.field ? null : error?.text} />
            <button type="submit" aria-disabled={saving} className="button-primary">
              {saving ? 'Sending…' : 'Send me a link'}
            </button>
          </Form>
        </>
      )}
    </main>
  )
}
