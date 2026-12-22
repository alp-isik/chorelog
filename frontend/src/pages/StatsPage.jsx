// The Stats page, tab 3: every log of the household, day by day, newest first,
// for everyone or for one person. The picked person is in the address
// (?person=2), so a reload keeps the pick. The button by the heading opens how
// often each chore was done (HowOftenPage), for the same person. The pencil
// ("Edit list") turns on edit mode, where a log can be removed. Someone who can
// remove none of the logs sees no pencil. When the logs do not load, the buttons
// stay: another person may load.

import { useState } from 'react'
import { Link } from 'react-router'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { usePageTitle } from '../browser/usePageTitle'
import { EditBar, EditSwitch } from '../components/EditMode'
import { ForwardIcon } from '../components/icons'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import { canRemoveSome } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import LoadFailed from '../messages/LoadFailed'
import StatusMessage from '../messages/StatusMessage'
import PersonPicker from '../people/PersonPicker'
import { personSearch, usePerson } from '../people/usePerson'
import { personEmptyText } from '../stats/words'

export default function StatsPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Stats')
  const household = useFetch('/group')
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  const logs = useLogPages(person ? `/completions/page?userId=${person}` : '/completions/page')
  const [editOn, setEditOn] = useState(false)
  const canEdit = canRemoveSome(logs, user, person)
  const editing = editOn && canEdit
  const loading = household.loading || logs.loading
  useKeptScroll(!loading)

  function emptyMessage() {
    const isYou = person === user.id
    const name = members.find((member) => member.id === person)?.username
    return (
      <div className="mt-6">
        <p className="text-lg break-words text-muted">
          {person ? personEmptyText(name, isYou, 'all') : 'Nothing logged yet.'}
        </p>
        {(!person || isYou) && (
          <Link to="/" className="button-outline mt-3 inline-block">
            Log a chore
          </Link>
        )}
      </div>
    )
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (loading) {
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
        {logs.error ? (
          <LoadFailed error={logs.error} onRetry={logs.reload} />
        ) : (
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
              empty={emptyMessage()}
            />
          </Reloading>
        )}
      </>
    )
  }

  return (
    <main className="@container mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader art={<PageArt name="pages/stats-clipboard" />} />
      <EditBar editing={editing}>
        <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
          Stats
        </h1>
        <Link
          to={`/stats/how-often${personSearch(person)}`}
          state={{ back: `/stats${personSearch(person)}` }}
          className="button-outline flex items-center px-2.5 pr-1 min-[360px]:ml-1"
        >
          How often
          <ForwardIcon />
        </Link>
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
