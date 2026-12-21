// The Stats page, tab 3: every log of the household, day by day, newest first,
// for everyone or for one person. The picked person is in the address
// (?person=2), so a reload keeps the pick. The button by the heading opens how
// often each chore was done (HowOftenPage), for the same person. The pencil
// ("Edit list") turns on edit mode, where a log can be removed. Someone who can
// remove none of the logs sees no pencil.

import { useState } from 'react'
import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import { EditBar, EditSwitch } from '../components/EditMode'
import { ForwardIcon } from '../components/icons'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import StatusMessage from '../components/StatusMessage'
import { useKeptScroll } from '../keptPlace'
import { canRemove } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import PersonPicker from '../people/PersonPicker'
import { personSearch, usePerson } from '../people/usePerson'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function StatsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Stats')
  const household = useFetch('/group')
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  const logs = useLogPages(person ? `/completions/page?userId=${person}` : '/completions/page')
  const [editOn, setEditOn] = useState(false)
  const canEdit = logs.logs.some((log) => canRemove(log, user))
  const editing = editOn && canEdit
  const loads = [household, logs]
  useKeptScroll(!loads.some((load) => load.loading))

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
        <PersonPicker
          legend="Show logs of"
          members={members}
          userId={user.id}
          picked={person}
          onPick={pickPerson}
        />
        <Reloading on={logs.changing}>
          <LogBook
            // A new person starts without an error or an open question.
            key={person}
            pages={logs}
            user={user}
            members={members}
            heading={heading}
            DayHeading="h2"
            canEdit={canEdit}
            editing={editing}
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
      <AppHeader art={<PageArt name="pages/stats-clipboard" />} />
      <EditBar editing={editing}>
        <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
          Stats
        </h1>
        {!editing && (
          <Link
            to={`/stats/how-often${personSearch(person)}`}
            state={{ back: `/stats${personSearch(person)}` }}
            className="button-outline flex items-center px-2.5 pr-1 min-[360px]:ml-1"
          >
            How often
            <ForwardIcon />
          </Link>
        )}
        {canEdit && (
          <div className="ml-auto">
            <EditSwitch editing={editing} onToggle={() => setEditOn((on) => !on)} />
          </div>
        )}
      </EditBar>
      <StatusMessage text={editing ? 'Edit mode is on.' : null} className="sr-only" />
      {content()}
    </main>
  )
}
