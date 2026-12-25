// The settings, opened by the gear on People, in two groups. "You": your name, email and
// password, log out and delete the account. "The household": its name and time zone (admins
// change them), and leaving it. The arrow goes back to People. In a trial there is no email, no
// password and nothing to leave: its end is in the note over the page (TrialNote).

import { useRef } from 'react'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import PageLink from '../components/PageLink'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import DeleteAccountSection from '../settings/DeleteAccountSection'
import EmailForm from '../settings/EmailForm'
import HouseholdForms from '../settings/HouseholdForms'
import LeaveSection from '../settings/LeaveSection'
import LogOutButtons from '../settings/LogOutButtons'
import NameForm from '../settings/NameForm'
import PasswordForm from '../settings/PasswordForm'

const MAX_USERNAME = 30

export default function SettingsPage() {
  const { user, refreshUser } = useAuth()
  const isTrial = Boolean(user.group.trialEndsAt)
  const heading = usePageTitle('Settings')
  const youHeading = useRef(null)
  const householdHeading = useRef(null)
  // The people decide if an owner may leave or delete the account. Until they are here, those
  // two parts keep their room and do not show.
  const household = useFetch('/group')
  const members = household.data?.group.members
  const { showBriefly } = useMessages()

  // After a save, "Save" goes away: the focus goes to the heading of its group.
  function tellSaved(groupHeading, message) {
    groupHeading.current?.focus({ preventScroll: true })
    showBriefly(message)
  }

  // A leave or a delete that was refused: the people or the role can be others by now.
  async function reloadPeople() {
    household.reload()
    await refreshUser()
  }

  async function saveUsername(username) {
    await apiRequest('/auth/me', { method: 'PATCH', body: { username } })
    tellSaved(youHeading, `Saved ${username}.`)
    await refreshUser()
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      {/* At night the cottage has its lights on. */}
      <AppHeader
        art={
          <>
            <PageArt name="pages/settings-cottage-day" className="day-only" lazy />
            <PageArt name="pages/settings-cottage-night" className="night-only" lazy />
          </>
        }
      />
      <PageHeading heading={heading} back="/people">
        Settings
      </PageHeading>

      <section aria-labelledby="settings-you" className="mt-5">
        <GroupHeading id="settings-you" ref={youHeading}>
          You
        </GroupHeading>
        <section className="card mt-3">
          <NameForm
            key={user.username}
            label="Your name"
            name={user.username}
            maxLength={MAX_USERNAME}
            emptyText="Your name needs at least one letter."
            onSave={saveUsername}
          />
          {!isTrial && (
            <div className="mt-2 -mb-[12px] divide-y-2 divide-ink/15">
              <EmailForm onSaved={(email) => showBriefly(`Saved ${email}.`)} />
              <PasswordForm
                onSaved={() => showBriefly('Password changed. Other phones are logged out.')}
              />
            </div>
          )}
        </section>
        {!isTrial && <LogOutButtons />}
        {!isTrial && !household.error && (
          <div className={members ? undefined : 'invisible'}>
            <DeleteAccountSection members={members} onRefused={reloadPeople} />
          </div>
        )}
        <PageLink to="/privacy" state={{ back: '/people/settings' }} className="mt-2">
          What ChoreLog stores about you
        </PageLink>
      </section>

      <section aria-labelledby="settings-household" className="mt-8">
        <GroupHeading id="settings-household" ref={householdHeading}>
          The household
        </GroupHeading>
        <HouseholdForms
          members={members}
          onSaved={(message) => tellSaved(householdHeading, message)}
        />
        {household.error && <LoadFailed error={household.error} onRetry={household.reload} />}
        {!isTrial && !household.error && (
          <div className={members ? undefined : 'invisible'}>
            <LeaveSection members={members} onRefused={reloadPeople} />
          </div>
        )}
      </section>
    </main>
  )
}

// The size has a limit, so "household" fits a small phone with large text.
function GroupHeading({ id, ref, children }) {
  return (
    <h2 id={id} ref={ref} tabIndex={-1} className="font-marker text-[min(1.5rem,11vw)] font-bold">
      {children}
    </h2>
  )
}
