// For someone in no household: start a new one, or join one with an invite
// code. One form is open, and a button under it opens the other. Starting
// comes first, or joining for someone who came by a join link. At the end, a
// quiet link deletes the account. After a
// start, the page shows the invite code and link to share, until
// "Go to my household". The new household is in the route state, so
// RequireNoHousehold lets the owner stay when their user loads again (they
// come back from the app they shared the code in).

import { useId, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import { codeInSearch } from '../invite/joinLink'
import AppHeader from '../layout/AppHeader'
import DeleteAccountSection from '../settings/DeleteAccountSection'
import HouseholdReady from '../start/HouseholdReady'
import JoinForm from '../start/JoinForm'
import StartForm from '../start/StartForm'

export default function StartPage() {
  const { refreshUser, lostAccess } = useAuth()
  const lostAccessId = useId()
  const navigate = useNavigate()
  const heading = usePageTitle('Join or start')
  const { search, state } = useLocation()
  // The household this user just started: { name, inviteCode }.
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
      {/* Someone removed them. The focus goes to the h1, so a screen reader reads it with that. */}
      {lostAccess && !newHousehold && (
        <p id={lostAccessId} className="mt-4 text-lg font-bold break-words">
          {lostAccess}
        </p>
      )}
      {/* With large text, the picture goes under the heading. */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          aria-describedby={lostAccess ? lostAccessId : undefined}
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
          <DeleteAccountSection />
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
