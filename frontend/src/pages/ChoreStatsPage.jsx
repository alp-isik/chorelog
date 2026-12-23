// The page of one chore, opened from Chores or How often: your log of today with Undo, who
// did it last and the last 10 days, how often it was done in a period, by whom and with which
// option, and its logs of that period, with the same pencil as on Stats to remove one. Also for
// an archived chore. The tab it was opened from stays open: /chores/:id from Chores,
// /stats/chores/:id from How often.

import { useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import { CategoryArt } from '../categories/CategoryArt'
import { EditBar, EditSwitch } from '../components/EditMode'
import PageLink from '../components/PageLink'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import { backLabel } from '../layout/backLabel'
import PageHeading from '../layout/PageHeading'
import { canRemoveSome } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import UndoMyLog from '../logbook/UndoMyLog'
import { useLogPages } from '../logbook/useLogPages'
import LoadFailed from '../messages/LoadFailed'
import StatusMessage from '../messages/StatusMessage'
import { isInPeriod, usePeriod } from '../period/period'
import PeriodHeading from '../period/PeriodHeading'
import ChoreLastDone from '../stats/ChoreLastDone'
import ChoreShares from '../stats/ChoreShares'
import { EMPTY_TEXTS } from '../stats/words'
import { dayKey } from '../time/time'
import { useToday } from '../time/useToday'

export default function ChoreStatsPage() {
  const { user } = useAuth()
  const { timeZone } = user.group
  const todayKey = useToday(timeZone)
  const { id } = useParams()
  const { state, pathname } = useLocation()
  const period = usePeriod(timeZone)
  const stats = useFetch(`/stats/chores/${id}?${period.query}`)
  const logs = useLogPages(`/tasks/${id}/completions?${period.query}`)
  // For your own log, which stays at the top in each period.
  const logsToday = useLogPages(`/tasks/${id}/completions?period=day`)
  const logsHeading = useRef(null)
  const [editOn, setEditOn] = useState(false)
  const canEdit = canRemoveSome(logs, user)
  const editing = editOn && canEdit
  const name = stats.data?.chore.name ?? state?.choreName ?? 'Chore'
  const heading = usePageTitle(name)
  // Newest first, so this is your last one.
  const myLog = logsToday.logs.find(
    (log) => log.user.id === user.id && dayKey(new Date(log.completedAt), timeZone) === todayKey,
  )

  // After a remove in the list, or a new log.
  function handleLogsChanged() {
    stats.reload()
    logsToday.reload()
  }

  function handleMyLogGone() {
    logsToday.remove(myLog)
    logs.remove(myLog)
    stats.reload()
    // No heading when the person went to another page before the answer.
    heading.current?.focus({ preventScroll: true })
  }

  function logsContent(members, everLogged) {
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    const emptyText = EMPTY_TEXTS[everLogged ? stats.data.period : 'all']
    return (
      <Reloading on={logs.changing}>
        <LogBook
          // The logs of another period start without an error or an open question.
          key={period.query}
          pages={logs}
          holds={(log) => isInPeriod(log.completedAt, stats.data)}
          user={user}
          members={members}
          heading={logsHeading}
          DayHeading="h3"
          canEdit={canEdit}
          editing={editing}
          empty={<p className="mt-4 text-lg text-muted">{emptyText}</p>}
          onChanged={handleLogsChanged}
        />
      </Reloading>
    )
  }

  // Without state (a link from elsewhere): back to the page of the tab.
  const back = state?.back ?? (pathname.startsWith('/chores/') ? '/' : '/stats')

  function content() {
    // A chore that is gone for good, or an address with no valid id (400, /chores/abc): to try
    // again can't help.
    if (stats.error?.status === 404 || stats.error?.status === 400) {
      return (
        <div className="mt-4">
          <p role="alert" className="font-bold text-danger">
            {stats.error.status === 400 ? 'This chore was not found.' : stats.error.message}
          </p>
          <PageLink to={back} className="mt-1">
            {backLabel(back)}
          </PageLink>
        </div>
      )
    }
    if (stats.error) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    // All at once: a late one would push the page down.
    if (stats.loading || logs.loading || logsToday.loading) {
      return <p className="mt-6 text-muted">Loading…</p>
    }
    const { chore, people } = stats.data
    const members = people.filter((person) => person.isMember)
    const everLogged = people.some((person) => person.lastLoggedAt !== null)

    return (
      <>
        <ChoreTags chore={chore} />
        {/* key: after an undo, the line of the log before it is a new one. */}
        {myLog && (
          <UndoMyLog key={myLog.id} log={myLog} timeZone={timeZone} onGone={handleMyLogGone} />
        )}
        <ChoreLastDone stats={stats.data} members={members} userId={user.id} />

        {/* A chore that nobody ever logged has nothing to count: the logs say so. */}
        {everLogged && (
          <section className="mt-10">
            {/* The period is the heading on screen, as on How often. */}
            <h2 className="sr-only">How often</h2>
            <PeriodHeading state={period} label="Show stats for" />
            <Reloading on={stats.changing}>
              <ChoreShares stats={stats.data} members={members} userId={user.id} />
            </Reloading>
          </section>
        )}

        <section className="mt-6 flow-root">
          <EditBar editing={editing}>
            <h2 ref={logsHeading} tabIndex={-1} className="font-marker text-2xl font-bold">
              Logs
            </h2>
            {canEdit && (
              <div className="ml-auto">
                <EditSwitch editing={editing} onToggle={() => setEditOn((on) => !on)} />
              </div>
            )}
          </EditBar>
          <StatusMessage text={editing ? 'Edit mode is on.' : null} className="sr-only" />
          {logsContent(members, everLogged)}
        </section>
      </>
    )
  }

  return (
    <main className="@container mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader />
      <PageHeading heading={heading} back={back}>
        {name}
      </PageHeading>
      {content()}
    </main>
  )
}

// The category with its picture, and a mark on an archived chore.
function ChoreTags({ chore }) {
  if (!chore.category && chore.isActive) {
    return null
  }
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
      {chore.category && (
        <span className="flex min-w-0 items-center gap-4">
          <span className="min-w-0 font-marker text-xl font-bold break-words">
            {chore.category.name}
          </span>
          <CategoryArt name={chore.category.name} picture={chore.category.picture} />
        </span>
      )}
      {!chore.isActive && (
        <span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-bold">
          Archived
        </span>
      )}
    </p>
  )
}
