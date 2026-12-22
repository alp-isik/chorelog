// The account settings, opened by the gear on the profile page: your name,
// email and password, log out and log out everywhere, and delete the
// account, each in a card. The arrow goes back to the profile.

import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import { useMessages } from '../messages/messages'
import DeleteAccountSection from '../profile/DeleteAccountSection'
import EmailForm from '../profile/EmailForm'
import LogOutButtons from '../profile/LogOutButtons'
import PasswordForm from '../profile/PasswordForm'
import UsernameForm from '../profile/UsernameForm'

export default function AccountSettingsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Account settings')
  // The delete needs the people in the household.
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
      <section className="card mt-4">
        <UsernameForm key={user.username} onSaved={handleNameSaved} />
        <EmailForm onSaved={(email) => showBriefly(`Saved ${email}.`)} />
        <PasswordForm
          onSaved={() => showBriefly('Password changed. Other phones are logged out.')}
        />
      </section>
      <LogOutButtons />

      {household.data && <DeleteAccountSection group={household.data.group} />}
    </main>
  )
}
