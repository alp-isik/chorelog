// The account settings, opened by the gear on the profile page: your name,
// email and password, log out and log out everywhere, leave the household
// and delete the account. The arrow goes back to the profile.

import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import { BackIcon } from '../components/icons'
import LeaveSection from '../household/LeaveSection'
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
  // Leave and delete need the people in the household.
  const household = useFetch('/group')

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader />
      <div className="mt-4 flex items-center gap-3">
        <Link
          to="/profile"
          aria-label="Back to profile"
          title="Back to profile"
          className="button-icon"
        >
          <BackIcon />
        </Link>
        <h1 ref={heading} tabIndex={-1} className="min-w-0 font-marker text-3xl font-bold">
          Account settings
        </h1>
      </div>

      {/* A saved name starts the form fresh. The Save button goes away with
          it, so the focus moves to the heading. */}
      <UsernameForm key={user.username} onSaved={() => heading.current.focus()} />
      <EmailForm />
      <PasswordForm />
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
