// The account settings, opened by the gear on the profile page: your name,
// color, email and password, log out and log out everywhere, leave the household
// and delete the account. The arrow goes back to the profile.

import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import PageHeading from '../components/PageHeading'
import LeaveSection from '../household/LeaveSection'
import { useMessages } from '../messages'
import ColorPicker from '../profile/ColorPicker'
import DeleteAccountSection from '../profile/DeleteAccountSection'
import EmailForm from '../profile/EmailForm'
import LogOutButtons from '../profile/LogOutButtons'
import PasswordForm from '../profile/PasswordForm'
import UsernameForm from '../profile/UsernameForm'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function AccountSettingsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Account settings')
  // The colors, leave and delete need the people in the household.
  const household = useFetch('/group')
  const { showBriefly } = useMessages()

  function handleNameSaved(name) {
    heading.current?.focus()
    showBriefly(`Saved ${name}.`)
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader />
      <PageHeading heading={heading} back="/profile">
        Account settings
      </PageHeading>

      {/* A saved name starts the form fresh. The Save button goes away with
          it, so the focus moves to the heading. */}
      <UsernameForm key={user.username} onSaved={handleNameSaved} />
      <ColorPicker household={household} />
      <EmailForm onSaved={(email) => showBriefly(`Saved ${email}.`)} />
      <PasswordForm onSaved={() => showBriefly('Password changed. Other phones are logged out.')} />
      <LogOutButtons />

      {household.data && (
        <>
          <LeaveSection group={household.data.group} />
          <DeleteAccountSection group={household.data.group} />
        </>
      )}
    </main>
  )
}
