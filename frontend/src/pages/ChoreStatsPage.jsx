// The page of one chore, also of an archived one: your log of today with Undo, who did it last,
// how often it was done in a period and by whom, and its logs of that period. The tab it was
// opened from stays open: /chores/:id from Chores, /history/chores/:id from History.

import { useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../browser/usePageTitle'
import CategoryHeading from '../categories/CategoryHeading'
import { priorityText } from '../chores/chorePoints'
import { EditBar, EditSwitch } from '../components/EditMode'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import { canRemoveSome, hasPencil } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import UndoMyLog from '../logbook/UndoMyLog'
import { useLogPages } from '../logbook/useLogPages'
import LoadFailed from '../messages/LoadFailed'
import NotFound from '../messages/NotFound'
import StatusMessage from '../messages/StatusMessage'
import { isInPeriod, usePeriod } from '../period/period'
import PeriodHeading from '../period/PeriodHeading'
import { showsPoints } from '../points/pointsShown'
import { placeOfChore } from '../rooms/places'
import { useHome } from '../rooms/useHome'
import ChoreLastDone from '../stats/ChoreLastDone'
import { SharesOfNames, SharesOfPeople } from '../stats/ChoreShares'
import { EMPTY_TEXTS } from '../stats/words'
import { dayKey } from '../time/time'
import { useToday } from '../time/useToday'
import '../layout/page-columns.css'
import '../stats/stats-wide.css'

export default function ChoreStatsPage() {
  const { user } = useAuth()
  const { timeZone } = user.household
  const todayKey = useToday(timeZone)
  const { id } = useParams()
  const { state, pathname } = useLocation()
  const period = usePeriod(timeZone)
  const stats = useFetch(`/stats/chores/${id}?${period.query}`)
  const logs = useLogPages(`/chores/${id}/logs?${period.query}`)
  // For your own log, which stays at the top in each period.
  const logsToday = useLogPages(`/chores/${id}/logs?period=day`)
  // Its place in a home with rooms: the numbers have only its category from before them.
  const home = useHome()
  const chores = useFetch(home.rooms.length > 0 ? '/chores' : null)
  const logsHeading = useRef(null)
  const [editOn, setEditOn] = useState(false)
  const canEdit = hasPencil(logs, user)
  const editing = editOn && canEdit
  // The days of the picked period, or null while its numbers load or when they failed: stats.data is
  // of the period before it then.
  const pickedDays = stats.error || stats.changing ? null : stats.data
  const name = stats.data?.chore.name ?? state?.choreName ?? 'Chore'
  const heading = usePageTitle(name)
  // Newest first, so this is your last one.
  const myLog = logsToday.logs.find(
    (log) => log.user.id === user.id && dayKey(new Date(log.doneAt), timeZone) === todayKey,
  )

  // After a remove in the list, or a new log.
  function handleLogsChanged() {
    stats.reload()
    logsToday.reload()
    // Only the API knows if a log that moved is still in the list.
    if (!pickedDays) {
      logs.reload()
    }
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
    // The numbers of the picked period can fail while its logs load.
    const shownPeriod = stats.error ? period.period : stats.data.period
    const emptyText = EMPTY_TEXTS[everLogged ? shownPeriod : 'all']
    const priority = showsPoints(user) && priorityText(logs.logs)
    return (
      <Reloading on={logs.changing}>
        {priority && <p className="mt-part text-muted">{priority}</p>}
        <LogBook
          // The logs of another period start without an error or an open question.
          key={period.query}
          pages={logs}
          holds={(log) => !pickedDays || isInPeriod(log.doneAt, pickedDays)}
          user={user}
          members={members}
          heading={logsHeading}
          DayHeading="h3"
          canEdit={canEdit}
          keepsRoom={canRemoveSome(logs, user)}
          editing={editing}
          empty={<p className="mt-part text-lg text-muted">{emptyText}</p>}
          onChanged={handleLogsChanged}
        />
      </Reloading>
    )
  }

  // Without state (a link from elsewhere): back to the page of the tab.
  const back = state?.back ?? (pathname.startsWith('/chores/') ? '/' : '/history')

  function content() {
    // 404: the chore is gone for good. 400: an address with no valid id (/chores/abc). To try
    // again can't help.
    const isBadAddress = stats.error?.status === 400
    if (isBadAddress || stats.error?.status === 404) {
      return (
        <NotFound
          text={isBadAddress ? 'This chore was not found.' : stats.error.message}
          back={back}
        />
      )
    }
    // Another period that fails says so under its name: the rest of the page stays.
    if (stats.error && !stats.data) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    // All at once: a late one would push the page down. changing: a log was saved since the last
    // visit, and it can bring the line with Undo.
    const placeLoading = home.isLoading || chores.loading
    if (stats.loading || logs.loading || logsToday.loading || logsToday.changing || placeLoading) {
      return <p className="mt-group text-muted">Loading…</p>
    }
    const { chore, people } = stats.data
    // Not in the list any more, when it is archived: a log has the chore too.
    const listedChore =
      chores.data?.chores.find((one) => one.id === chore.id) ?? logs.logs[0]?.chore
    const place = listedChore && placeOfChore(listedChore, home)
    const members = people.filter((person) => person.isMember)
    const everLogged = people.some((person) => person.lastLoggedAt !== null)

    return (
      <div className="page-columns">
        <div className="page-side">
          <section className="page-card">
            <PlaceHeading chore={chore} group={place ?? chore.category} />
            {/* key: after an undo, the line of the log before it is a new one. */}
            {myLog && (
              <UndoMyLog key={myLog.id} log={myLog} timeZone={timeZone} onGone={handleMyLogGone} />
            )}
            <ChoreLastDone
              stats={stats.data}
              members={members}
              userId={user.id}
              // The line with Undo brings room of its own.
              className={myLog ? 'mt-near' : 'mt-part'}
            />
          </section>

          {/* A chore that nobody ever logged has nothing to count: the logs say so. */}
          {everLogged && (
            <section className="page-card">
              {/* The period is the heading on screen, as on How often. */}
              <h2 className="sr-only">How often</h2>
              <PeriodHeading state={period} />
              {stats.error && (
                <div className="pb-2">
                  <LoadFailed error={stats.error} onRetry={stats.reload} />
                </div>
              )}
              {!stats.error && stats.data.times > 0 && (
                <Reloading on={stats.changing}>
                  <SharesOfPeople stats={stats.data} members={members} userId={user.id} />
                  <SharesOfNames stats={stats.data} members={members} userId={user.id} />
                </Reloading>
              )}
            </section>
          )}
        </div>

        <div className="page-main">
          <section className="page-card">
            <EditBar editing={editing} isInCard>
              <h2 ref={logsHeading} tabIndex={-1} className="card-title">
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
        </div>
      </div>
    )
  }

  return (
    <main className="@container page page-with-tabs">
      <AppHeader />
      <PageHeading heading={heading} back={back}>
        {name}
      </PageHeading>
      {content()}
    </main>
  )
}

// The title of the first card: where the chore stands in the list, a place or a category, with its
// picture and its color, as on Chores. And a mark on an archived chore.
function PlaceHeading({ chore, group }) {
  const mark = !chore.isActive && (
    <span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-bold">
      Archived
    </span>
  )
  if (!group) {
    return mark && <p className="mt-part">{mark}</p>
  }
  return (
    <CategoryHeading name={group.name} picture={group.picture}>
      {mark}
    </CategoryHeading>
  )
}
