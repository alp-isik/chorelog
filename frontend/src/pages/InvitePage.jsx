// A join link that someone opens who is in a household already, or in a trial. It says whose invite
// it is, what is in the way, and how to go on. Someone in another household leaves it and joins with
// one button. The code stays in the address through all of it.

import { Link, useLocation } from 'react-router'
import { mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import { useHousehold } from '../household/useHousehold'
import { useSwitchHousehold } from '../household/useSwitchHousehold'
import InviteNote from '../invite/InviteNote'
import { codeInSearch, keepCode } from '../invite/joinLink'
import { useInvite } from '../invite/useInvite'
import AppHeader from '../layout/AppHeader'
import BoardPage from '../layout/BoardPage'
import StatusScreen from '../layout/StatusScreen'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'

export default function InvitePage() {
  const code = codeInSearch(useLocation().search)
  const invite = useInvite(code)
  // The one they are in: who is there says what a leave does to it.
  const household = useHousehold()

  if (invite.loading || household.loading) {
    return <StatusScreen message="Loading…" />
  }
  return <Invite code={code} invite={invite} household={household} />
}

function Invite({ code, invite, household }) {
  const { user } = useAuth()
  const heading = usePageTitle('Invite')

  function content() {
    if (invite.error) {
      return <LoadFailed error={invite.error} onRetry={invite.reload} />
    }
    if (invite.stopped) {
      return (
        <>
          <Text>{invite.stoppedHelp}</Text>
          <WayBack isMain>
            {user.household.trialEndsAt ? 'Back to the trial' : 'Go to Chores'}
          </WayBack>
        </>
      )
    }
    if (invite.isMine) {
      return <WayBack isMain>Go to Chores</WayBack>
    }
    if (user.household.trialEndsAt) {
      return <InTrial />
    }
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    const { members } = household.data.household
    if (mustHandOver(user, members)) {
      return <MustHandOver name={user.household.name} />
    }
    return (
      <InAnotherHousehold
        code={code}
        name={invite.name}
        members={members}
        onRefused={household.reloadWithUser}
      />
    )
  }

  return (
    <BoardPage art="pages/start-boxes" className="page min-h-dvh">
      <AppHeader />
      <div className="mt-group">
        <InviteNote>
          <h1 ref={heading} tabIndex={-1}>
            {invite.isMine ? `You are already in ${invite.name}` : invite.title}
          </h1>
        </InviteNote>
      </div>
      {content()}
    </BoardPage>
  )
}

// The trial goes on until the new account or the login is there (RequireGuest), so Back leads to it.
function InTrial() {
  const { search } = useLocation()

  return (
    <>
      <Text>You are only trying the app now. To join, you need an account.</Text>
      <Text>Joining ends the trial, and all you did in it is deleted.</Text>
      <Link to={keepCode('/register', search)} className="button-primary mt-6 block text-center">
        Make an account or log in
      </Link>
      <WayBack>Back to the trial</WayBack>
    </>
  )
}

// code, name: of the household that invites. members: everyone in the one they are in.
function InAnotherHousehold({ code, name, members, onRefused }) {
  const { user } = useAuth()
  const { question, oldHome, deletesHousehold, leaveAndJoin, saving, error } = useSwitchHousehold({
    code,
    name,
    members,
    onRefused,
  })

  return (
    <>
      <Text>You are in {user.household.name} now. You can be in one household at a time.</Text>
      <Text>
        {question} {oldHome}
      </Text>
      <button
        type="button"
        onClick={leaveAndJoin}
        aria-disabled={saving}
        className={`mt-6 ${deletesHousehold ? 'button-danger w-full py-3' : 'button-primary'}`}
      >
        Leave and join
      </button>
      <ErrorMessage text={error?.text} className="mt-2" />
      <WayBack>Stay in {user.household.name}</WayBack>
    </>
  )
}

// On People, the code of this invite waits in its field (JoinOtherRow).
function MustHandOver({ name }) {
  const { search } = useLocation()

  return (
    <>
      <Text>
        You own {name}, and others live there. Before you leave, make one of them the owner.
      </Text>
      <Text>This invite waits for you.</Text>
      <Link to={keepCode('/people', search)} className="button-primary mt-6 block text-center">
        Pick a new owner
      </Link>
      <WayBack>Stay in {name}</WayBack>
    </>
  )
}

function Text({ children }) {
  return <p className="mt-part text-lg break-words">{children}</p>
}

// isMain: the one thing to do here.
function WayBack({ isMain = false, children }) {
  const look = isMain ? 'button-primary mt-6' : 'button-outline mt-3 w-full py-3'
  return (
    <Link to="/" className={`block text-center ${look}`}>
      {children}
    </Link>
  )
}
