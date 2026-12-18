// The Stats page, tab 3: every log of the household, day by day, newest first,
// for everyone or for one person. The picked person is in the address
// (?person=2), so a reload keeps the pick. The button by the heading opens how
// often each chore was done (HowOftenPage): that counts everyone, so it stands
// over the choice of a person.

import { useId } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import { ForwardIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import { useKeptScroll } from '../keptPlace'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function StatsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Stats')
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const household = useFetch('/group')
  const members = household.data?.group.members

  // Someone who is not in the household any more has no button, so the page
  // shows everyone.
  const asked = Number(params.get('person'))
  const isKnown = !members || members.some((member) => member.id === asked)
  const person = asked && isKnown ? asked : null
  const logs = useLogPages(person ? `/completions/page?userId=${person}` : '/completions/page')
  const loads = [household, logs]
  useKeptScroll(!loads.some((load) => load.loading))

  function pickPerson(id) {
    setParams(id ? { person: id } : {}, { replace: true })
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
      <AppHeader>
        <div className="min-w-0 flex-1">
          <PageArt name="stats-clipboard" className="mx-auto" />
        </div>
      </AppHeader>
      <p className="mt-1 font-marker text-lg font-bold break-words">{user.group.name}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
          Stats
        </h1>
        <Link
          to="/stats/how-often"
          state={{ back: `/stats${search}` }}
          className="button-outline flex items-center gap-1 pr-1.5"
        >
          How often
          <ForwardIcon />
        </Link>
      </div>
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
