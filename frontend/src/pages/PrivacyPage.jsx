// What ChoreLog stores about a person, who sees it, for how long, and what they can do. Each line
// says what the code does: when that changes, change the line. Open with and without a login.

import { useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import AppHeader from '../layout/AppHeader'
import BoardPage from '../layout/BoardPage'
import PageHeading from '../layout/PageHeading'
import { PRIVACY_FACTS } from '../privacy/privacyFacts'

// The form that opened this page in a new tab (PrivacyLink), or null. Only these two: anybody can
// make a link with another address in it.
function formBefore(search) {
  const from = new URLSearchParams(search).get('from') ?? ''
  return ['/register', '/keep-trial'].includes(from.split('?')[0]) ? from : null
}

export default function PrivacyPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Privacy')
  const form = formBefore(useLocation().search)
  const usualBack = user ? '/people/settings' : '/register'

  return (
    <BoardPage art="pages/stats-clipboard">
      <AppHeader />
      <PageHeading heading={heading} back={form ?? usualBack} closesTab={form !== null}>
        Privacy
      </PageHeading>
      <p className="mt-part text-lg">
        ChoreLog stores only what it needs to work for you and your household. It has no ads and no
        trackers, and it sells nothing about you.
      </p>

      <Part title="What is stored">
        <Line name="Your account">
          your name, email, color and household. Your password only in a form that nobody can turn
          back into the password. The link for a new password is stored in such a form too, until
          you use it or ask for the next one.
        </Line>
        <Line name="Your household">
          its name, time zone and other settings, floors, rooms and chores, with who added each
          chore, and who is in it, with their role.
        </Line>
        <Line name="Your logs">
          the chore, what you picked in its list, such as the dish, the rooms, the day and time, how
          many, and your note.
        </Line>
        <Line name="Your days off">
          the first and the last day, when you mark them. No reason. Also the day you joined your
          household.
        </Line>
        <Line name="On your phone">
          a cookie that keeps you logged in, until you log out or do not open the app for 60 days.
          After “Log out”, a cookie that stops the old login, for 61 days. Also a log that is not
          sent yet. Light or dark, your household and your last choices in the app stay until you
          clear the data of this site in your browser.
        </Line>
        <Line name="Against guessed passwords and spam">
          your internet address, and the email you type to log in or to get a new password. Only in
          the memory of the server, for at most 2 days.
        </Line>
      </Part>

      <Part title="Who sees it">
        <Line name="Your household">
          your name, color, role, logs, notes, days off and the day you joined. They do not see your
          email.
        </Line>
        <Line name="Someone with your invite link">
          the name of the household, before they join.
        </Line>
        <Line name="Who runs ChoreLog">
          <Fact name="contact" />. They can open the database, but nobody can read your password.
        </Line>
        <Line name="The company with the server">
          <Fact name="host" />. All that is stored is there.
        </Line>
        <Line name="The company that sends the mails">
          <Fact name="mailService" />. It gets your email when you ask for a new password.
        </Line>
      </Part>

      <Part title="For how long">
        <Line name="Your account">
          until you delete it. Then your name, email and password go at once. Your logs and notes
          stay in the household, under “Deleted member”: the others keep what was done at home. Your
          days off go at once too.
        </Line>
        <Line name="A household that you leave">
          your logs, notes and days off stay there, under your name, until you delete your account.
        </Line>
        <Line name="A household">
          until the last person leaves it or deletes their account. Then it goes at once, with all
          its chores, logs and notes.
        </Line>
        <Line name="A trial without an account">
          one day. Then all of it is deleted. When you make an account and keep the household, it
          and your logs stay, like any other.
        </Line>
      </Part>

      <Part title="What you can do">
        <Line name="See it">
          your account is in the settings, and your logs are on History. For a copy of all of it,
          write to the contact below.
        </Line>
        <Line name="Fix it">
          change your name, email and password in the settings. Remove a wrong log on History, for
          30 days. Change or delete your days off on People.
        </Line>
        <Line name="Delete it">
          “Delete account” in the settings, or on the start page when you are in no household.
        </Line>
        <Line name="Ask or complain">
          write to <Fact name="contact" />. You can also go to the data protection authority of your
          country. In Norway, that is Datatilsynet.
        </Line>
      </Part>

      <h2 className="mt-section font-marker text-2xl font-bold">Your age</h2>
      <p className="mt-2">
        You need to be at least <Fact name="lowestAge" /> years old to make an account.
      </p>
    </BoardPage>
  )
}

function Part({ title, children }) {
  return (
    <section className="mt-section">
      <h2 className="font-marker text-2xl font-bold">{title}</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5">{children}</ul>
    </section>
  )
}

function Line({ name, children }) {
  return (
    <li>
      <strong>{name}:</strong> {children}
    </li>
  )
}

function Fact({ name }) {
  return (
    PRIVACY_FACTS[name] ?? (
      <mark className="bg-sticky px-1 text-on-sticky">[{name}: not decided yet]</mark>
    )
  )
}
