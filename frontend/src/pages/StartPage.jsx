// For someone in no household: join one with an invite code, or start a
// new one. After a start, the page shows the invite code to share.

import { useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import FormField from '../components/FormField'

export default function StartPage() {
  const { refreshUser } = useAuth()
  // The household this user just started: { name, inviteCode }.
  const [newHousehold, setNewHousehold] = useState(null)

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-12">
      <AppHeader />
      {newHousehold ? (
        <HouseholdReady household={newHousehold} onContinue={refreshUser} />
      ) : (
        <>
          <h1 className="mt-10 font-marker text-4xl font-bold">Your household</h1>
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
          <CreateForm onCreated={setNewHousehold} />
        </>
      )}
    </main>
  )
}

function JoinForm({ onJoined }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSending(true)
    try {
      await apiRequest('/group/join', { method: 'POST', body: { inviteCode: code } })
      await onJoined()
    } catch (joinError) {
      setError(joinError.message)
      setSending(false)
    }
  }

  return (
    <section className="mt-8">
      <h2 className="font-marker text-2xl font-bold">Join with a code</h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <FormField
          label="Invite code"
          required
          minLength={8}
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase().trim())}
        />
        <p className="text-muted">Ask someone in the household for the 8-character code.</p>
        {error && (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="button-primary">
          {sending ? 'Joining...' : 'Join household'}
        </button>
      </form>
    </section>
  )
}

function CreateForm({ onCreated }) {
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  // The phone's time zone. It decides when a week starts for the points.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Give the household a name.')
      return
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest('/group', {
        method: 'POST',
        body: { name: trimmedName, timeZone },
      })
      onCreated({ name: data.group.name, inviteCode: data.group.inviteCode })
    } catch (createError) {
      setError(createError.message)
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
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p className="text-muted">
          Time zone: {timeZone}. It decides when a new week starts for the points.
        </p>
        {error && (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="button-primary">
          {sending ? 'Starting...' : 'Start household'}
        </button>
      </form>
    </section>
  )
}

function HouseholdReady({ household, onContinue }) {
  // 'idle', 'copied' or 'failed'
  const [copyStatus, setCopyStatus] = useState('idle')
  // The clipboard works only on https or localhost, not on a phone that
  // opens the dev server by its network address.
  const canCopy = Boolean(navigator.clipboard)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(household.inviteCode)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  const copyLabels = {
    idle: 'Copy the code',
    copied: 'Copied',
    failed: "Can't copy here. Write the code down.",
  }

  return (
    <section>
      <h1 className="mt-10 font-marker text-4xl font-bold">{household.name} is ready</h1>
      <p className="mt-3 text-lg">Send this code to the people you live with. They join with it.</p>
      <p className="mt-6 inline-block -rotate-1 rounded-sm bg-sticky px-5 py-3 font-marker text-4xl font-bold tracking-[0.15em] text-on-sticky">
        {household.inviteCode}
      </p>
      {canCopy && (
        <button type="button" onClick={handleCopy} className="button-outline mt-4 block">
          {copyLabels[copyStatus]}
        </button>
      )}
      <button type="button" onClick={onContinue} className="button-primary mt-10">
        Go to my household
      </button>
    </section>
  )
}
