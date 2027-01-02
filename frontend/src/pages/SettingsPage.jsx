// The settings, opened by the gear on People. "You": your name, email and password, and log out.
// "The household", only for admins: its name, time zone and points. Last of all, "Delete account". Leaving
// the household is on People, where its name is. The arrow goes back there. In a trial there is no
// email, no password and no account to delete, and "Log out" ends it, after a question (LogOutRow).

import { useRef, useState } from 'react'
import { MAX_USERNAME } from '../api/limits'
import { apiRequest } from '../api/request'
import PageArt from '../art/PageArt'
import { EMPTY_USERNAME } from '../auth/accountChecks'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useIsWide } from '../browser/useIsWide'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import { useHousehold } from '../household/useHousehold'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import DeleteAccountSection from '../settings/DeleteAccountSection'
import EmailForm from '../settings/EmailForm'
import HouseholdForms from '../settings/HouseholdForms'
import LogOutButtons from '../settings/LogOutButtons'
import NameForm from '../settings/NameForm'
import PasswordForm from '../settings/PasswordForm'
import '../household/people-wide.css'
import '../layout/page-columns.css'

export default function SettingsPage() {
  const { user, refreshUser } = useAuth()
  // Settled when the page opens: the two layouts have other parents, so a change while it is open (a
  // tablet that turns) would draw the forms anew, and what is typed in them would be lost.
  const [isWide] = useState(useIsWide())
  const isTrial = Boolean(user.household.trialEndsAt)
  const heading = usePageTitle('Settings')
  const youHeading = useRef(null)
  const householdHeading = useRef(null)
  // The people decide if an owner may delete the account. Until they are here, that part keeps its
  // room and does not show.
  const household = useHousehold()
  const members = household.data?.household.members
  const { showBriefly } = useMessages()

  // After a save, "Save" goes away: the focus goes to the heading of its group.
  function tellSaved(groupHeading, message) {
    groupHeading.current?.focus({ preventScroll: true })
    showBriefly(message)
  }

  async function saveUsername(username) {
    await apiRequest('/auth/me', { method: 'PATCH', body: { username } })
    tellSaved(youHeading, 'Saved your name.')
    await refreshUser()
  }

  // At night the cottage has its lights on.
  const art = (
    <>
      <PageArt name="pages/settings-cottage-day" className="day-only" lazy />
      <PageArt name="pages/settings-cottage-night" className="night-only" lazy />
    </>
  )

  const you = (
    <section aria-labelledby="settings-you" className="page-card pb-[16px]">
      <CardHeading id="settings-you" ref={youHeading}>
        You
      </CardHeading>
      <div className="mt-part">
        <NameForm
          label="Your name"
          name={user.username}
          maxLength={MAX_USERNAME}
          emptyText={EMPTY_USERNAME}
          onSave={saveUsername}
        />
      </div>
      {!isTrial && (
        <div className="mt-2 -mb-[12px] divide-y-2 divide-ink/15">
          <EmailForm onSaved={() => showBriefly('Saved your email.')} />
          <PasswordForm
            onSaved={() => showBriefly('Saved your password. Other phones are logged out.')}
          />
        </div>
      )}
    </section>
  )

  const theHousehold = isAdmin(user) && (
    <section aria-labelledby="settings-household" className="page-card pb-[16px]">
      <CardHeading id="settings-household" ref={householdHeading}>
        The household
      </CardHeading>
      <HouseholdForms onSaved={(message) => tellSaved(householdHeading, message)} />
    </section>
  )

  const deleteAccount = !isTrial && (
    <>
      {household.error ? (
        <LoadFailed error={household.error} onRetry={household.reload} />
      ) : (
        <div className={members ? undefined : 'invisible'}>
          <DeleteAccountSection members={members} onRefused={household.reloadWithUser} />
        </div>
      )}
    </>
  )

  return (
    <main className="page page-with-tabs">
      <AppHeader art={art} />
      <PageHeading heading={heading} back="/people" art={art}>
        Settings
      </PageHeading>

      {isWide ? (
        <div className="page-columns">
          <div className="page-main">
            <div className="settings-cards">
              {you}
              {theHousehold}
            </div>
          </div>
          <div className="page-side">
            <LogOutButtons />
            {deleteAccount}
          </div>
        </div>
      ) : (
        <div className="page-columns">
          {you}
          <LogOutButtons />
          {theHousehold}
          {deleteAccount}
        </div>
      )}
    </main>
  )
}
