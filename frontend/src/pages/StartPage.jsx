// For someone in no household: start a new one, or join one with an invite code. First the two
// choices, or one form at once: the join form after a join link, or the one picked in a trial. With
// one form open, a button under it opens the other. Each is a step for Back: the open form is in the
// route state. At the end, in quiet words, "Log out" and "Delete account".
//
// After a start, the page asks which rooms the home has, with a way to skip it. Then it shows the
// invite code and link to share, until "Go to my household". The new household is in the route state,
// so RequireNoHousehold lets the owner stay. Back from there opens the household, as it is made.

import { useEffect, useEffectEvent, useId, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router'
import PageArt from '../art/PageArt'
import LogOutLink from '../auth/LogOutLink'
import { useAuth } from '../auth/useAuth'
import { useIsGone } from '../browser/useIsGone'
import { usePageTitle } from '../browser/usePageTitle'
import ChoiceCard from '../components/ChoiceCard'
import { codeInSearch } from '../invite/joinLink'
import AppHeader from '../layout/AppHeader'
import BoardPage from '../layout/BoardPage'
import RoomsForm from '../rooms/RoomsForm'
import RoomsQuestion, { ROOMS_QUESTION, SkipRooms } from '../rooms/RoomsQuestion'
import DeleteAccountSection from '../settings/DeleteAccountSection'
import HouseholdReady from '../start/HouseholdReady'
import JoinForm from '../start/JoinForm'
import StartForm from '../start/StartForm'

export default function StartPage() {
  const { user, refreshUser, lostAccess } = useAuth()
  const lostAccessId = useId()
  const navigate = useNavigate()
  const isGone = useIsGone()
  const { search, state } = useLocation()
  // The step right after a start: the rooms.
  const asksRooms = state?.asksRooms === true
  const heading = usePageTitle(asksRooms ? ROOMS_QUESTION : 'Join or start')
  // The household this user just started: { name, inviteCode }.
  const newHousehold = state?.newHousehold
  const linkCode = codeInSearch(search)
  // The open form, 'start' or 'join', or null: nothing is picked yet. state.form: picked in a trial,
  // before the account (RequireHousehold).
  const form = state?.form ?? (linkCode ? 'join' : null)
  // A tap opened the form, so its field takes the focus. Not after Back.
  const focusFirst = useNavigationType() !== 'POP' && state?.focusesField === true
  const [continueError, setContinueError] = useState(null)

  // So the guards know the household when the person goes back from its first pages. After those show:
  // earlier, the guards would send the person past them.
  const isNewToUser = Boolean(newHousehold) && !user.householdId
  const learnHousehold = useEffectEvent(() => refreshUser())
  useEffect(() => {
    if (isNewToUser) {
      learnHousehold()
    }
  }, [isNewToUser])

  // The form goes away, here and after the rooms: the focus moves to the heading, which says what
  // comes now (usePageTitle).
  function handleCreated(household) {
    navigate('/start', { replace: true, state: { newHousehold: household, asksRooms: true } })
  }

  // Not when a slow save ends after "Skip for now", and the person is in the household already.
  function showInvite() {
    if (isGone.current) {
      return
    }
    navigate('/start', { replace: true, state: { newHousehold } })
  }

  function openForm(name) {
    navigate({ search }, { state: { form: name, focusesField: true } })
  }

  async function goToHousehold() {
    setContinueError(null)
    const freshUser = await refreshUser()
    if (!freshUser?.householdId) {
      setContinueError('Your household did not load. Try again.')
      return
    }
    navigate('/', { replace: true })
  }

  if (asksRooms) {
    return (
      <BoardPage art="pages/start-boxes" className="page min-h-dvh">
        <AppHeader />
        <RoomsQuestion heading={heading} isOnBoard />
        <RoomsForm onSaved={showInvite}>
          <SkipRooms onSkip={showInvite} />
        </RoomsForm>
      </BoardPage>
    )
  }

  return (
    <BoardPage art="pages/start-boxes" className="page min-h-dvh">
      <AppHeader />
      {/* They left, or someone removed them. The focus goes to the h1, so a screen reader reads it with that. */}
      {lostAccess && !newHousehold && (
        <p id={lostAccessId} className="mt-group text-lg font-bold break-words">
          {lostAccess}
        </p>
      )}
      {/* With large text, the picture goes under the heading. */}
      <div className="mt-near flex flex-wrap items-center justify-between gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          aria-describedby={lostAccess ? lostAccessId : undefined}
          className="min-w-0 flex-1 basis-40 font-marker text-3xl font-bold break-words min-[375px]:text-4xl"
        >
          {newHousehold ? `${newHousehold.name} is ready` : 'Your household'}
        </h1>
        <PageArt name="pages/start-boxes" className="shrink-0 max-[359px]:w-24! wide:hidden!" />
      </div>
      {newHousehold ? (
        <HouseholdReady household={newHousehold} onContinue={goToHousehold} error={continueError} />
      ) : (
        <>
          {form === null && (
            <div className="mt-group grid gap-3">
              <ChoiceCard
                label="Join with a code"
                text="Someone at home uses ChoreLog and gave you a code."
                onOpen={() => openForm('join')}
              />
              <ChoiceCard
                label="Start a new household"
                text="You are the first one at home. You invite the others later."
                onOpen={() => openForm('start')}
              />
            </div>
          )}
          {form === 'start' && (
            <>
              <StartForm
                focusFirst={focusFirst}
                onCreated={handleCreated}
                onRefused={refreshUser}
              />
              <OtherWay
                question="Have a code?"
                label="Join with a code"
                onOpen={() => openForm('join')}
              />
            </>
          )}
          {form === 'join' && (
            <>
              <JoinForm linkCode={linkCode} focusFirst={focusFirst} />
              <OtherWay
                question={linkCode ? 'Not your household?' : 'No household yet?'}
                label="Start a new household"
                onOpen={() => openForm('start')}
              />
            </>
          )}
          <LogOutLink className="mt-8" />
          <DeleteAccountSection />
        </>
      )}
    </BoardPage>
  )
}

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
