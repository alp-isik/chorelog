// The Stats page, tab 3: every log of the household, day by day, newest first,
// for everyone or for one person, and of all months or one of them. Both picks are in the
// address (?person=2&month=2026-11), so a reload keeps them. The link by the heading opens how
// often each chore was done (HowOftenPage), for the same person. The pencil
// ("Edit list") turns on edit mode, where a log can be removed. Someone who can
// remove none of the logs sees no pencil. When the logs do not load, the buttons
// stay: another person may load.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import { EditBar, EditSwitch } from '../components/EditMode'
import PageLink from '../components/PageLink'
import Reloading from '../components/Reloading'
import WordSelect from '../components/WordSelect'
import AppHeader from '../layout/AppHeader'
import { canRemoveSome } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import { daysOfMonth, listSearch, useMonth } from '../logbook/useMonth'
import LoadFailed from '../messages/LoadFailed'
import NothingYet from '../messages/NothingYet'
import StatusMessage from '../messages/StatusMessage'
import PersonPicker from '../people/PersonPicker'
import { usePerson } from '../people/usePerson'
import { monthText } from '../points/words'
import { emptyMonthText, EMPTY_TEXTS, personEmptyText } from '../stats/words'
import { dayKey, today } from '../time/time'

const ALL_MONTHS = 'All months'

function logsPath(person, month) {
  const query = new URLSearchParams({
    ...(person && { userId: person }),
    ...(month && daysOfMonth(month)),
  })
  return query.size > 0 ? `/completions/page?${query}` : '/completions/page'
}

export default function StatsPage() {
  const { user } = useAuth()
  const todayKey = today(user.group.timeZone)
  const heading = usePageTitle('Stats')
  const household = useFetch('/group')
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  const months = useFetch('/completions/months')
  const [month, pickMonth] = useMonth()
  const logs = useLogPages(logsPath(person, month))
  const [editOn, setEditOn] = useState(false)
  const canEdit = canRemoveSome(logs, user, person)
  const editing = editOn && canEdit
  const loading = household.loading || logs.loading || months.loading
  useKeptScroll(!loading)
  useOpenTabTap(() => {
    household.reload()
    months.reload()
    logs.reload()
  })

  // The picked month is there too when it has no logs, or none any more.
  const monthChoices = [...new Set([...(months.data?.months ?? []), ...(month ? [month] : [])])]
    .sort((a, b) => b.localeCompare(a))
    .map((one) => [one, monthText(one, todayKey)])

  function emptyMessage() {
    const isYou = person === user.id
    const name = members.find((member) => member.id === person)?.username
    let text = person ? personEmptyText(name, isYou, 'all') : EMPTY_TEXTS.all
    if (month) {
      text = emptyMonthText(monthText(month, todayKey), name, isYou)
    }
    return <NothingYet text={text} canLog={!month && (!person || isYou)} className="mt-6" />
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
        {(month || monthChoices.length > 1) && (
          <WordSelect
            label="Show logs of the month"
            choices={[['', ALL_MONTHS], ...monthChoices]}
            value={month ?? ''}
            onPick={pickMonth}
            className="mt-3 w-fit font-marker text-xl"
          >
            {month ? monthText(month, todayKey) : ALL_MONTHS}
          </WordSelect>
        )}
        {logs.error ? (
          <LoadFailed error={logs.error} onRetry={logs.reload} />
        ) : (
          <Reloading on={logs.changing}>
            <LogBook
              // Another list starts without an error or an open question.
              key={`${person} ${month}`}
              holds={(log) =>
                dayKey(new Date(log.completedAt), user.group.timeZone).startsWith(month ?? '')
              }
              onChanged={months.reload}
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
        <PageLink
          to={`/stats/how-often${listSearch(person, month)}`}
          state={{ back: `/stats${listSearch(person, month)}` }}
          className="ml-0 max-[359px]:pl-0 max-[359px]:text-base"
        >
          How often
        </PageLink>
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
