// The History page, tab 3: a chart of the chores of everyone in a week, a month, a year or all time,
// and the logs of the same days, newest first with a card for each day, for everyone or for the person that was
// tapped in the chart. Both picks are in the address (?person=2&chart=month&day=2026-11-01), so a
// reload keeps them. With the pencil, a log can be removed. How often and Rooms open from here.

import { useRef, useState } from 'react'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import { EditBar, EditSwitch } from '../components/EditMode'
import PageLink from '../components/PageLink'
import Reloading from '../components/Reloading'
import { useHousehold } from '../household/useHousehold'
import AppHeader from '../layout/AppHeader'
import HeadingArt from '../layout/HeadingArt'
import { canRemoveSome, hasPencil } from '../logbook/canRemove'
import LogBook from '../logbook/LogBook'
import { useLogPages } from '../logbook/useLogPages'
import LoadFailed from '../messages/LoadFailed'
import NothingYet from '../messages/NothingYet'
import StatusMessage from '../messages/StatusMessage'
import { usePerson } from '../people/usePerson'
import { useHome } from '../rooms/useHome'
import ChartPeriodHeading from '../stats/ChartPeriodHeading'
import { listSearch, periodTitle, useChartPeriod } from '../stats/chartPeriod'
import ChoreChart from '../stats/ChoreChart'
import { EMPTY_TEXTS, emptyPastText, personEmptyText } from '../stats/words'
import { dayKey, today } from '../time/time'
import '../layout/page-columns.css'
import '../stats/stats-wide.css'

function chartPath({ kind, day }) {
  return `/stats/chart?${new URLSearchParams({ period: kind, ...(day && { day }) })}`
}

function logsPath(person, { from, to }) {
  const query = new URLSearchParams({
    ...(person && { userId: person }),
    ...(from && { from, to }),
  })
  return query.size > 0 ? `/completions/page?${query}` : '/completions/page'
}

export default function HistoryPage() {
  const { user } = useAuth()
  const todayKey = today(user.group.timeZone)
  const heading = usePageTitle('History')
  const household = useHousehold()
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  const period = useChartPeriod(todayKey)
  const chart = useFetch(chartPath(period))
  const logs = useLogPages(logsPath(person, period))
  const [editOn, setEditOn] = useState(false)
  const canEdit = hasPencil(logs, user, person)
  const editing = editOn && canEdit
  // When the rooms do not load, only the way to them is not there.
  const home = useHome()
  // The page opens with all of it at once. Then it stays: after an error, the next chart and the next
  // logs load in their own place.
  const [isOpen, setIsOpen] = useState(false)
  if (!isOpen && !(household.loading || logs.loading || chart.loading || home.isLoading)) {
    setIsOpen(true)
  }
  // Together with the page under it: on a small phone, the link has a line of its own.
  const hasRooms = isOpen && home.rooms.length > 0
  useKeptScroll(isOpen)
  useOpenTabTap(() => {
    household.reload()
    chart.reload()
    home.reload()
    logs.reload()
  })

  // This list with its picks, for the way back.
  const back = `/history${listSearch(person, period.asked)}`

  function isInChartPeriod(log) {
    const day = dayKey(new Date(log.completedAt), user.group.timeZone)
    return period.kind === 'all' || (day >= period.from && day <= period.to)
  }

  const pickedName = members?.find((member) => member.id === person)?.username

  function emptyMessage() {
    const isYou = person === user.id
    const shownPeriod = period.justEnded ?? period.kind
    let text = EMPTY_TEXTS[shownPeriod]
    if (!period.isNow && !period.justEnded) {
      text = emptyPastText(period.kind, periodTitle(period, todayKey), pickedName, isYou)
    } else if (person) {
      text = personEmptyText(pickedName, isYou, shownPeriod)
    }
    const canLog = period.isNow && (!person || isYou)
    return (
      <section className="page-card">
        <CardHeading>Logs</CardHeading>
        <NothingYet text={text} canLog={canLog} className="mt-part" />
      </section>
    )
  }

  function chartContent() {
    if (chart.error) {
      return <LoadFailed error={chart.error} onRetry={chart.reload} />
    }
    if (chart.loading) {
      return <p className="mt-part text-muted">Loading…</p>
    }
    return (
      <Reloading on={chart.changing}>
        <ChoreChart
          chart={chart.data}
          members={members}
          userId={user.id}
          picked={person}
          onPick={pickPerson}
          onOpenMonth={(day) => period.pick('month', day)}
        />
      </Reloading>
    )
  }

  function logsContent() {
    // The picks stay when the logs do not load: those of another person may.
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    if (logs.loading) {
      return <p className="text-muted">Loading…</p>
    }
    return (
      <Reloading on={logs.changing || home.changing}>
        <LogBook
          // Another list starts without an error or an open question.
          key={logsPath(person, period)}
          pages={logs}
          holds={isInChartPeriod}
          user={user}
          members={members}
          heading={heading}
          DayHeading="h2"
          canEdit={canEdit}
          keepsRoom={canRemoveSome(logs, user, person)}
          editing={editing}
          showChore
          inCards
          empty={emptyMessage()}
          onChanged={chart.reload}
        />
      </Reloading>
    )
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    // Loading again when it is open: the person is in another household now.
    if (!isOpen || household.loading) {
      return <p className="mt-group text-muted">Loading…</p>
    }
    return (
      <div className="page-columns">
        <div className="page-side page-side-stays">
          <section className="page-card">
            <ChartPeriodHeading
              period={period}
              todayKey={todayKey}
              // The first day is the same in the chart of before, so a quick press never passes it.
              hasEarlier={!chart.error && chart.data?.firstDay < period.from}
            />
            {chartContent()}
            {members.length > 1 && (
              <PickedLogs
                name={pickedName}
                isYou={person === user.id}
                canPick={!chart.error && !chart.loading}
                onAll={() => pickPerson(null)}
              />
            )}
            <div className="flex flex-wrap gap-x-8">
              <PageLink
                to={`/history/how-often${listSearch(person, period.asked)}`}
                state={{ back }}
              >
                See how often
              </PageLink>
              {hasRooms && (
                <PageLink to="/history/rooms" state={{ back }}>
                  See rooms
                </PageLink>
              )}
            </div>
          </section>
        </div>
        <div className="page-main">{logsContent()}</div>
      </div>
    )
  }

  const art = <PageArt name="pages/stats-clipboard" />

  return (
    <main className="@container page page-with-tabs">
      <AppHeader art={art} />
      <EditBar editing={editing}>
        <h1 ref={heading} tabIndex={-1} className="page-title">
          History
        </h1>
        <HeadingArt>{art}</HeadingArt>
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

// Whose logs show, under the names to tap, always with the same room. name: the picked person, or undefined.
// canPick: the chart is there, with the names to tap.
function PickedLogs({ name, isYou, canPick, onAll }) {
  const line = useRef(null)
  const picked = isYou ? 'Your logs' : `Logs of ${name}`

  // The button goes away: the focus goes to the line beside it.
  function showEveryone() {
    line.current.focus({ preventScroll: true })
    onAll()
  }

  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">
      <p
        ref={line}
        tabIndex={-1}
        className="min-w-0 flex-[1_1_min-content] break-words text-muted"
        role="status"
      >
        {name ? picked : 'Logs of everyone.'}
        {!name && canPick && ' Tap a name for one person.'}
      </p>
      {name && (
        <button type="button" onClick={showEveryone} className="button-text shrink-0">
          Show everyone
        </button>
      )}
    </div>
  )
}
