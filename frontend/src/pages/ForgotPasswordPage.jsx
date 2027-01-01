// "Forgot your password?": asks for a mail with a link to a new one. It never says if the email has
// an account, as the API does not tell. From the login page, and from the settings for a person who
// is logged in and forgot it.

import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { checkEmail } from '../auth/accountChecks'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import { LINK_WORDS } from '../components/PageLink'
import { keepCode } from '../invite/joinLink'
import AppHeader from '../layout/AppHeader'
import BoardPage from '../layout/BoardPage'
import PageHeading from '../layout/PageHeading'
import ErrorMessage from '../messages/ErrorMessage'
import StatusMessage from '../messages/StatusMessage'

export default function ForgotPasswordPage() {
  const { user } = useAuth()
  const { search, state } = useLocation()
  // Typed on the page to log in or to make an account (KeepTyped), or the one of the settings.
  const [kept, keep] = useOutletContext()
  const [email, setEmail] = useState(state?.email ?? kept.email)
  const [isSent, setIsSent] = useState(false)
  const [isSentAgain, setIsSentAgain] = useState(false)
  const heading = usePageTitle('Forgot your password?')
  const { error, setError, saving, save } = useSave()

  function changeEmail(event) {
    setEmail(event.target.value)
    keep({ ...kept, email: event.target.value })
  }

  const sendMail = () => apiRequest('/auth/forgot-password', { method: 'POST', body: { email } })

  async function handleSubmit() {
    const worked = await save(sendMail, 'Could not send a link.')
    if (worked) {
      setIsSent(true)
      heading.current.focus()
    }
  }

  async function sendAgain() {
    setIsSentAgain(false)
    const worked = await save(sendMail, 'Could not send a new mail.')
    setIsSentAgain(worked)
  }

  // Back to the form. The button goes away with its part of the page.
  function changeAddress() {
    setIsSent(false)
    setIsSentAgain(false)
    setError(null)
    heading.current.focus()
  }

  return (
    <BoardPage art="pages/register-key">
      <AppHeader />
      <PageHeading heading={heading} back={user ? '/people/settings' : keepCode('/login', search)}>
        {isSent ? 'Look in your mail' : 'Forgot your password?'}
      </PageHeading>
      {isSent ? (
        <div className="mt-part space-y-4 text-lg">
          <p>
            If <strong className="break-words">{email.trim()}</strong> has an account, a mail with a
            link is on its way. The link works once, for 30 minutes.
          </p>
          <p>No mail after a few minutes? Look in the spam, and check the email above.</p>
          <button
            type="button"
            onClick={sendAgain}
            aria-disabled={saving}
            className="button-outline w-full py-3"
          >
            {saving ? 'Sending…' : 'Send a new mail'}
          </button>
          <ErrorMessage text={error?.text} />
          <StatusMessage text={isSentAgain ? 'Done. Only the newest link works.' : null} />
          <button type="button" onClick={changeAddress} className={`button-text ${LINK_WORDS}`}>
            Use another email
            <ForwardIcon />
          </button>
        </div>
      ) : (
        <>
          <p className="mt-part text-lg">
            Type the email of your account. You get a mail with a link to pick a new password.
          </p>
          <Form
            check={() => checkEmail(email)}
            error={error}
            setError={setError}
            onSubmit={handleSubmit}
            className="mt-group space-y-4"
          >
            <FormField
              label="Email"
              field="email"
              error={error}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={changeEmail}
            />
            <ErrorMessage text={error?.field ? null : error?.text} />
            <button type="submit" aria-disabled={saving} className="button-primary">
              {saving ? 'Sending…' : 'Send me a link'}
            </button>
          </Form>
        </>
      )}
    </BoardPage>
  )
}
