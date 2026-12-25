// What ChoreLog stores about a person, who sees it, for how long, and what they can do. Each line
// says what the code does: when that changes, change the line. Open with and without a login.

import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import { PRIVACY_FACTS } from '../privacy/privacyFacts'

export default function PrivacyPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Privacy')

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-12">
      <AppHeader />
      <PageHeading heading={heading} back={user ? '/people/settings' : '/register'}>
        Privacy
      </PageHeading>
      <p className="mt-5 text-lg">
        ChoreLog stores only what it needs to work for you and your household. It has no ads and no
        trackers, and it sells nothing about you.
      </p>

      <Part title="What is stored">
        <Line name="Your account">
          your name, email, color and household. Your password only in a form that nobody can turn
          back into the password.
        </Line>
        <Line name="Your household">
          its name, time zone and chores, and who is in it, with their role.
        </Line>
        <Line name="Your logs">the chore, the day and time, how many, and your note.</Line>
        <Line name="On your phone">
          a cookie that keeps you logged in, light or dark, your household and last choices in the
          app, and a log that is not sent yet.
        </Line>
        <Line name="Against guessed passwords and spam">
          your internet address, and the email you type to log in or to get a new password. Only in
          the memory of the server, for at most 2 days.
        </Line>
      </Part>

      <Part title="Who sees it">
        <Line name="Your household">
          your name, color, role, logs and notes. They do not see your email.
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
          stay in the household, under “Deleted member”: the points of the others need them.
        </Line>
        <Line name="A household">
          until the last person leaves it or deletes their account. Then it goes at once, with all
          its chores, logs and notes.
        </Line>
        <Line name="A trial without an account">one day. Then all of it is deleted.</Line>
      </Part>

      <Part title="What you can do">
        <Line name="See it">
          your account is in the settings, and your logs are on Stats. For a copy of all of it,
          write to the contact below.
        </Line>
        <Line name="Fix it">
          change your name, email and password in the settings. Remove a wrong log on Stats, for 30
          days.
        </Line>
        <Line name="Delete it">“Delete account” in the settings.</Line>
        <Line name="Ask or complain">
          write to <Fact name="contact" />. You can also go to the data protection authority of your
          country. In Norway, that is Datatilsynet.
        </Line>
      </Part>

      <h2 className="mt-8 font-marker text-2xl font-bold">Your age</h2>
      <p className="mt-2">
        You need to be at least <Fact name="lowestAge" /> years old to make an account.
      </p>
    </main>
  )
}

function Part({ title, children }) {
  return (
    <section className="mt-8">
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
