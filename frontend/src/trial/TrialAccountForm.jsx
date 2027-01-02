// The form for an account in a trial, with what happens to the household of the trial over it. After
// "Keep" that household is theirs, and the page asks for its rooms (KeepTrialPage). After the other two the account is in no household, and the
// guards open /start on the form of the pick (RequireHousehold).

import { useNavigate } from 'react-router'
import { useSave } from '../api/useSave'
import { accountProblem, checkNewAccount } from '../auth/accountChecks'
import NewAccountFields from '../auth/NewAccountFields'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import PageLink from '../components/PageLink'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'
import PrivacyLink from '../privacy/PrivacyLink'

// pick: 'keep', 'start' or 'join'. account: { username, email, password }, kept by the page.
export default function TrialAccountForm({ pick, account, onChange }) {
  const { user, keepTrial, register } = useAuth()
  const navigate = useNavigate()
  const { error, setError, saving, save } = useSave()
  const { showBriefly } = useMessages()
  const keeps = pick === 'keep'

  async function handleSubmit() {
    const { username, email, password } = account
    const worked = await save(
      () => (keeps ? keepTrial(account) : register(username.trim(), email.trim(), password)),
      'Could not make the account.',
      (saveError) => accountProblem(saveError, ['name', 'email', 'password']),
    )
    if (worked && keeps) {
      showBriefly(`Your account is ready. ${user.household.name} is yours now.`)
      navigate('/keep-trial', { replace: true, state: { asksRooms: true } })
    }
  }

  return (
    <>
      <TrialHome name={user.household.name} pick={pick} />
      <Form
        check={() => checkNewAccount(account)}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-group space-y-4"
      >
        <NewAccountFields
          account={account}
          onChange={onChange}
          error={error}
          emailTaken={
            <>
              <p className="mt-1">To use that account, log out of this trial first.</p>
              <PageLink to="/people">Go to People</PageLink>
            </>
          }
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Making your account…' : 'Make an account'}
        </button>
      </Form>
      <PrivacyLink className="mt-3" />
    </>
  )
}

// What happens to the household of the trial.
function TrialHome({ name, pick }) {
  const shownName = <strong className="break-words">{name}</strong>

  if (pick === 'keep') {
    return (
      <>
        <p className="mt-part text-lg">
          {shownName} becomes yours, with its chores, your changes and what you logged.
        </p>
        <p className="mt-2 text-lg">All invented people and logs go.</p>
      </>
    )
  }
  return (
    <>
      <p className="mt-part text-lg">
        {pick === 'join'
          ? 'After this, you type the code from home.'
          : 'After this, you name your new household.'}
      </p>
      <p className="mt-2 text-lg">{shownName} and what you did in it are deleted.</p>
    </>
  )
}
