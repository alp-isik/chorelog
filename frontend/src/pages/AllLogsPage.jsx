// Every log of the household, day by day, newest first, for everyone or for
// one person. The picked person is in the address (?person=2), so a reload
// keeps the pick and Profile can link to your own logs. Opened from Stats and
// from Profile: the arrow goes back to the page that opened it.

import { useId } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PageHeading from '../components/PageHeading'
import Reloading from '../components/Reloading'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function AllLogsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('All logs')
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const household = useFetch('/group')
  const members = household.data?.group.members

  // Someone who is not in the household any more has no button, so the page
  // shows everyone.
  const asked = Number(params.get('person'))
  const isKnown = !members || members.some((member) => member.id === asked)
  const person = asked && isKnown ? asked : null
  const logs = useLogPages(person ? `/completions/page?userId=${person}` : '/completions/page')

  const back = state?.back ?? '/stats'
  const loads = [household, logs]

  function pickPerson(id) {
    setParams(id ? { person: id } : {}, { replace: true, state })
  }

  function retry() {
    for (const load of loads) {
      load.reload()
    }
  }

  function content() {
    const failed = loads.find((load) => load.error)
    if (failed) {
      return <LoadFailed error={failed.error} onRetry={retry} />
    }
    if (loads.some((load) => load.loading)) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    return (
      <>
        <PersonPicker members={members} userId={user.id} picked={person} onPick={pickPerson} />
        <Reloading on={logs.changing}>
          <LogBook
            pages={logs}
            user={user}
            members={members}
            heading={heading}
            DayHeading="h2"
            showChore
            empty={
              <div className="mt-6">
                <p className="text-lg text-muted">Nothing logged yet.</p>
                <Link to="/" className="button-outline mt-3 inline-block">
                  Log a chore
                </Link>
              </div>
            }
          />
        </Reloading>
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader />
      <PageHeading heading={heading} back={back}>
        All logs
      </PageHeading>
      {content()}
    </main>
  )
}

// Everyone, you, then the others. picked: an id, or null for everyone.
function PersonPicker({ members, userId, picked, onPick }) {
  const name = useId()
  const others = members.filter((member) => member.id !== userId)
  const choices = [
    { id: null, label: 'Everyone' },
    { id: userId, label: 'You' },
    ...others.map((member) => ({ id: member.id, label: member.username })),
  ]

  return (
    <fieldset className="mt-4">
      <legend className="sr-only">Show logs of</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((choice) => (
          <label key={choice.id ?? 'everyone'} className="choice max-w-full break-words">
            <input
              type="radio"
              name={name}
              checked={picked === choice.id}
              onChange={() => onPick(choice.id)}
              className="sr-only"
            />
            {choice.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
