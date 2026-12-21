// For someone in no household: start a new one, or join one with an invite
// code. One form is open, and a button under it opens the other. Starting
// comes first, or joining for someone who came by a join link. After a
// start, the page shows the invite code and link to share, until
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
import ShareInvite from '../components/ShareInvite'
import { codeInSearch, tidyCode } from '../joinLink'
import { useInvite } from '../useInvite'
import { usePageTitle } from '../usePageTitle'

const CODE_LENGTH = 8

export default function StartPage() {
  const { refreshUser } = useAuth()
  const navigate = useNavigate()
  const heading = usePageTitle('Join or start')
  // The household this user just started: { name, inviteCode }.
  const { search, state } = useLocation()
  const newHousehold = state?.newHousehold
  const linkCode = codeInSearch(search)
  // The open form, 'start' or 'join'. switched: a tap opened it, so its
  // field takes the focus.
  const [form, setForm] = useState(linkCode ? 'join' : 'start')
  const [switched, setSwitched] = useState(false)
  const [continueError, setContinueError] = useState(null)

  // The form and its button go away: the focus moves to the heading, which
  // now says the household is ready.
  function handleCreated(household) {
    navigate('/start', { replace: true, state: { newHousehold: household } })
    heading.current.focus()
  }

  function openForm(name) {
    setForm(name)
    setSwitched(true)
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
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-12">
      <AppHeader withLogout />
      {/* With large text, the picture goes under the heading. */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 basis-40 font-marker text-3xl font-bold break-words min-[360px]:text-4xl"
        >
          {newHousehold ? `${newHousehold.name} is ready` : 'Your household'}
        </h1>
        <PageArt name="pages/start-boxes" className="shrink-0 max-[359px]:w-24!" />
      </div>
      {newHousehold ? (
        <HouseholdReady household={newHousehold} onContinue={goToHousehold} error={continueError} />
      ) : (
        <>
          {form === 'start' && (
            <>
              <StartForm focusFirst={switched} onCreated={handleCreated} onRefused={refreshUser} />
              <OtherWay
                question="Have a code?"
                label="Join with a code"
                onOpen={() => openForm('join')}
              />
            </>
          )}
          {form === 'join' && (
            <>
              <JoinForm linkCode={linkCode} focusFirst={switched} onJoined={refreshUser} />
              <OtherWay
                question="No household yet?"
                label="Start a new household"
                onOpen={() => openForm('start')}
              />
            </>
          )}
        </>
      )}
    </main>
  )
}

// The same pattern as "New here?" on the login page.
function OtherWay({ question, label, onOpen }) {
  return (
    <div className="mt-6">
      <p className="text-center text-muted">{question}</p>
      <button type="button" onClick={onOpen} className="button-outline mt-2 w-full py-3">
        {label}
      </button>
    </div>
  )
}

// linkCode: the code of a join link, or ''. The field starts with it.
function JoinForm({ linkCode, focusFirst, onJoined }) {
  const invite = useInvite(linkCode)
  const [code, setCode] = useState(linkCode)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const isLinkCode = linkCode !== '' && code === linkCode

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
      if (joinError.status === 400) {
        // In a household already: the answer of the first try got lost.
        await onJoined()
      }
      setError({ text: joinError.message })
    }
    setSending(false)
  }

  let help = `Ask someone in the household for it. It has ${CODE_LENGTH} characters.`
  if (isLinkCode) {
    help = 'The code came with your invite.'
  }
  if (isLinkCode && invite.stopped) {
    help = 'This invite has stopped working. Ask for a new one.'
  }

  return (
    <section className="mt-5">
      <h2 className="font-marker text-2xl font-bold break-words">
        {isLinkCode && invite.name ? `Join ${invite.name}` : 'Join with a code'}
      </h2>
      <form onSubmit={handleSubmit} className="mt-3 space-y-4">
        {/* No maxLength: a pasted code with spaces around it would be cut
            before the spaces are trimmed. */}
        <FormField
          label="Invite code"
          required
          autoFocus={focusFirst}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          errorId={error?.field === 'code' ? errorId : undefined}
          value={code}
          onChange={(event) => setCode(tidyCode(event.target.value))}
        />
        <p className="text-muted">{help}</p>
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Joining…' : 'Join household'}
        </button>
      </form>
    </section>
  )
}

// onRefused loads the user again: when the answer of the first try got lost, they
// are in the new household already, and the guards open it.
function StartForm({ focusFirst, onCreated, onRefused }) {
  const [name, setName] = useState('')
  const [starterChores, setStarterChores] = useState(true)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const choresHelpId = useId()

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
    // The phone's time zone decides when a day and a week start. Admins can
    // change it on the Household page.
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    try {
      const data = await apiRequest('/group', {
        method: 'POST',
        body: { name: trimmedName, timeZone, starterChores },
      })
      onCreated({ name: data.group.name, inviteCode: data.group.inviteCode })
    } catch (createError) {
      if (createError.status === 400) {
        await onRefused()
      }
      setError({ text: createError.message })
      setSending(false)
    }
  }

  return (
    <section className="mt-5">
      <h2 className="font-marker text-2xl font-bold">Start a new household</h2>
      <p className="mt-1 text-muted">
        Every chore gives points. More work, more points: you decide together.
      </p>
      <form onSubmit={handleSubmit} className="mt-3 space-y-4">
        <FormField
          label="Household name"
          required
          autoFocus={focusFirst}
          maxLength={50}
          errorId={error?.field === 'name' ? errorId : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div>
          <label className="flex items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={starterChores}
              onChange={(event) => setStarterChores(event.target.checked)}
              aria-describedby={choresHelpId}
              className="size-5 shrink-0 accent-marker"
            />
            Start with common chores
          </label>
          <p id={choresHelpId} className="mt-1 text-muted">
            Dishes, laundry, cleaning and more. You can change them later.
          </p>
        </div>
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
      <p className="mt-3 text-lg">
        Invite the people you live with. They join with this code, or with the link in the invite.
      </p>
      <div className="mt-6">
        <InviteCode code={household.inviteCode} />
      </div>
      <ShareInvite name={household.name} code={household.inviteCode} />
      <button type="button" onClick={onContinue} className="button-primary mt-10">
        Go to my household
      </button>
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
