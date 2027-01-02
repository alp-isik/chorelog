// "Make an account" in a trial. First the question which household the person wants: the one of the
// trial, a new one, or one from home. A pick opens the form for the account. Opened by the note on
// the pages of a trial (TrialNote). After "Keep", it asks once which rooms the home has: the invented
// ones are picked.

import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import ChoiceCard from '../components/ChoiceCard'
import PageLink from '../components/PageLink'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import RoomsQuestion, { ROOMS_QUESTION, SkipRooms } from '../rooms/RoomsQuestion'
import SavedRooms from '../rooms/SavedRooms'
import { useHome } from '../rooms/useHome'
import { pickInSearch, pickPath } from '../trial/householdPick'
import TrialAccountForm from '../trial/TrialAccountForm'

// The name of the visitor in a new trial. The API has it in data/examplePeople.js.
export const INVENTED_NAME = 'Nora'

const QUESTION_PATH = '/keep-trial'

export default function KeepTrialPage() {
  const { user } = useAuth()
  const { search, state } = useLocation()
  const navigate = useNavigate()
  const home = useHome()
  const pick = pickInSearch(search)
  const isTrial = Boolean(user.household.trialEndsAt)
  // The user is not in a trial any more a moment before the address has asksRooms.
  const [startedInTrial] = useState(isTrial)
  const asksRooms = !isTrial && (startedInTrial || state?.asksRooms === true)
  const accountTitle = pick ? 'Make an account' : 'Which household?'
  const title = asksRooms ? ROOMS_QUESTION : accountTitle
  const heading = usePageTitle(title)
  // A name that the visitor picked in the trial, not the invented one. Here and not in the form, so
  // what they typed is still there after another pick.
  const pickedName = user.username === INVENTED_NAME ? '' : user.username
  const [account, setAccount] = useState({ username: pickedName, email: '', password: '' })

  // The address has the same path, so usePageTitle does not see a new page.
  useEffect(() => {
    if (asksRooms) {
      heading.current.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [asksRooms, heading])

  if (asksRooms) {
    const openChores = () => navigate('/', { replace: true })
    return (
      <main className="page page-with-tabs page-narrow">
        <AppHeader />
        <RoomsQuestion heading={heading} />
        <SavedRooms heading={heading} onSaved={openChores} savesOnLeave={false}>
          <SkipRooms onSkip={openChores}>
            {/* The visitor can have taken all of them out. */}
            {home.isKnown && home.rooms.length === 0 ? undefined : 'Keep the rooms of the trial'}
          </SkipRooms>
        </SavedRooms>
      </main>
    )
  }
  if (!isTrial) {
    return <Navigate to="/" replace />
  }

  return (
    <main className={pick ? 'page page-with-tabs page-form page-narrow' : 'page page-with-tabs'}>
      <AppHeader />
      <PageHeading heading={heading} back={pick ? QUESTION_PATH : '/'}>
        {title}
      </PageHeading>
      {pick ? (
        <TrialAccountForm pick={pick} account={account} onChange={setAccount} />
      ) : (
        <HouseholdQuestion trialName={user.household.name} />
      )}
    </main>
  )
}

function HouseholdQuestion({ trialName }) {
  const navigate = useNavigate()
  const open = (pick) => navigate(pickPath(pick), { state: { back: QUESTION_PATH } })

  return (
    <>
      <p className="mt-part text-lg">Pick one, then make your account.</p>
      <div className="mt-group grid gap-3 wide:grid-cols-3 wide:gap-5">
        <ChoiceCard
          label={`Keep ${trialName}`}
          text="Your changes and your logs stay. The invented people go."
          onOpen={() => open('keep')}
        />
        <ChoiceCard
          label="Start a new household"
          text="A fresh start, with a name you pick."
          onOpen={() => open('start')}
        />
        <ChoiceCard
          label="Join with a code"
          text="Someone at home uses ChoreLog and gave you a code."
          onOpen={() => open('join')}
        />
      </div>
      <p className="mt-section text-muted">
        Do you have an account already? Then you don&apos;t need this trial.
      </p>
      <PageLink to="/people">Log out on People</PageLink>
    </>
  )
}
