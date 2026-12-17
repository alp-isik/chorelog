// For someone in no household: join one with an invite code, or start a
// new one. After a start, the page shows the invite code to share, until
// "Go to my household". The new household is in the route state, so
// RequireNoHousehold lets the owner stay when their user loads again (they
// come back from the app they shared the code in).

import { useId, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { apiRequest } from '../api'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import InviteCode from '../components/InviteCode'
import { codeInSearch, tidyCode } from '../joinLink'
import { usePageTitle } from '../usePageTitle'

const CODE_LENGTH = 8

export default function StartPage() {
  const { refreshUser } = useAuth()
  const navigate = useNavigate()
  const heading = usePageTitle('Join or start')
  // The household this user just started: { name, inviteCode }.
  const newHousehold = useLocation().state?.newHousehold
  const [continueError, setContinueError] = useState(null)

  // The form and its button go away: the focus moves to the heading, which
  // now says the household is ready.
  function handleCreated(household) {
    navigate('/start', { replace: true, state: { newHousehold: household } })
    heading.current.focus()
  }

  async function goToHousehold() {
    setContinueError(null)
    const freshUser = await refreshUser()
    if (!freshUser?.groupId) {
      setContinueError('Your household did not load. Try again.')
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-12">
      <AppHeader withLogout />
      <div className="mt-10 flex items-center justify-between gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          className="min-w-0 font-marker text-4xl font-bold break-words"
        >
          {newHousehold ? `${newHousehold.name} is ready` : 'Your household'}
        </h1>
        <PageArt name="start-boxes" className="shrink-0" />
      </div>
      {newHousehold ? (
        <HouseholdReady household={newHousehold} onContinue={goToHousehold} error={continueError} />
      ) : (
        <>
          <p className="mt-3 text-lg text-muted">
            Join the household you live in, or start a new one.
          </p>
          <JoinForm onJoined={refreshUser} />
          <p
            className="my-10 flex items-center gap-4 font-marker text-xl text-muted"
            aria-hidden="true"
          >
            <span className="h-0.5 flex-1 bg-muted/40" />
            or
            <span className="h-0.5 flex-1 bg-muted/40" />
          </p>
          <CreateForm onCreated={handleCreated} />
        </>
      )}
    </main>
  )
}

function JoinForm({ onJoined }) {
  // A join link has the code in its address: the field starts with it.
  const { search } = useLocation()
  const [code, setCode] = useState(() => codeInSearch(search))
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    if (code.length !== CODE_LENGTH) {
      setError({ field: 'code', text: `The code has ${CODE_LENGTH} letters and digits.` })
      return
    }

    setError(null)
    setSending(true)
    try {
      await apiRequest('/group/join', { method: 'POST', body: { inviteCode: code } })
      // The guards open the household when the user is loaded again.
      await onJoined()
    } catch (joinError) {
      setError({ text: joinError.message })
    }
    setSending(false)
  }

  return (
    <section className="mt-8">
      <h2 className="font-marker text-2xl font-bold">Join with a code</h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* No maxLength: a pasted code with spaces around it would be cut
            before the spaces are trimmed. */}
        <FormField
          label="Invite code"
          required
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          errorId={error?.field === 'code' ? errorId : undefined}
          value={code}
          onChange={(event) => setCode(tidyCode(event.target.value))}
        />
        <p className="text-muted">
          Ask someone in the household for the {CODE_LENGTH}-character code.
        </p>
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Joining…' : 'Join household'}
        </button>
      </form>
    </section>
  )
}

function CreateForm({ onCreated }) {
  const [name, setName] = useState('')
  const [starterChores, setStarterChores] = useState(true)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  // The phone's time zone. It decides when a week starts for the points.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError({ field: 'name', text: 'Give the household a name.' })
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest('/group', {
        method: 'POST',
        body: { name: trimmedName, timeZone, starterChores },
      })
      onCreated({ name: data.group.name, inviteCode: data.group.inviteCode })
    } catch (createError) {
      setError({ text: createError.message })
      setSending(false)
    }
  }

  return (
    <section>
      <h2 className="font-marker text-2xl font-bold">Start a new household</h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <FormField
          label="Household name"
          required
          maxLength={50}
          errorId={error?.field === 'name' ? errorId : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p className="text-muted">
          Time zone: {timeZone}. It decides when a new week starts for the points.
        </p>
        <label className="flex items-center gap-3 font-bold">
          <input
            type="checkbox"
            checked={starterChores}
            onChange={(event) => setStarterChores(event.target.checked)}
            className="size-5 accent-marker"
          />
          Start with common chores
        </label>
        <p className="text-muted">
          Dishes, laundry, cleaning and more. Admins can change them or add your own later.
        </p>
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Starting…' : 'Start household'}
        </button>
      </form>
    </section>
  )
}

function HouseholdReady({ household, onContinue, error }) {
  return (
    <section>
      <p className="mt-3 text-lg">Send this code to the people you live with. They join with it.</p>
      <div className="mt-6">
        <InviteCode code={household.inviteCode} />
      </div>
      <button type="button" onClick={onContinue} className="button-primary mt-10">
        Go to my household
      </button>
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
