// How often each chore was done, most first, opened from History: for everyone or for one person,
// in a period. Both picks are in the address (?person=2&period=month). The page opens on the
// period that this person picked last on this phone. A tap on a chore opens its page
// (ChoreStatsPage).

import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { usePageTitle } from '../browser/usePageTitle'
import CardHeading from '../components/CardHeading'
import Reloading from '../components/Reloading'
import { useHousehold } from '../household/useHousehold'
import AppHeader from '../layout/AppHeader'
import PageHeading from '../layout/PageHeading'
import LoadFailed from '../messages/LoadFailed'
import NothingYet from '../messages/NothingYet'
import PersonPicker from '../people/PersonPicker'
import { usePerson } from '../people/usePerson'
import { isOver, periodText, usePeriod } from '../period/period'
import PeriodHeading from '../period/PeriodHeading'
import { nameWithPlace } from '../rooms/choreGroups'
import { useHome } from '../rooms/useHome'
import { listSearch, useChartPeriod } from '../stats/chartPeriod'
import ChoreCounts from '../stats/ChoreCounts'
import { EMPTY_TEXTS, choresDoneText, comparisonText, personEmptyText } from '../stats/words'
import { today } from '../time/time'
import '../layout/page-columns.css'
import '../stats/stats-wide.css'

// The chores in the answer, or only those that one person did, with their own
// count. Most first.
function choresOf(chores, person) {
  if (!person) {
    return chores
  }
  return chores
    .map((chore) => {
      const people = chore.people.filter(({ id }) => id === person)
      return { ...chore, people, times: people[0]?.times ?? 0 }
    })
    .filter((chore) => chore.times > 0)
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
}

export default function HowOftenPage() {
  const { user } = useAuth()
  const heading = usePageTitle('How often')
  const household = useHousehold()
  const home = useHome()
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  // Only for the way back: the days that History showed.
  const { asked } = useChartPeriod(today(user.group.timeZone))
  const period = usePeriod(user.group.timeZone, {
    rememberAs: 'chorelog.howOften',
    userId: user.id,
  })
  const stats = useFetch(`/stats?${period.query}`)
  useKeptScroll(!household.loading && !stats.loading && !home.isLoading)

  // The old numbers stay on screen while a new period loads, so the texts
  // follow the data, not the picked period.
  const { data } = stats
  const chores = data && !stats.error ? choresOf(data.chores, person) : []
  const namedChores = chores.map((chore) => ({ ...chore, label: nameWithPlace(chore, home) }))
  const total = chores.reduce((sum, chore) => sum + chore.times, 0)

  // "Since Monday 14 Dec. 9 chores done. 4 more than the same part of last
  // week." The comparison is only for everyone.
  function totalText() {
    const comparison = !person && data.previous ? comparisonText(data, total) : ''
    return [periodText(data), `${choresDoneText(total)}.`, comparison].filter(Boolean).join(' ')
  }

  function emptyMessage() {
    const isYou = person === user.id
    const name = members.find((member) => member.id === person)?.username
    return (
      <NothingYet
        text={person ? personEmptyText(name, isYou, data.period) : EMPTY_TEXTS[data.period]}
        canLog={!isOver(data.period) && (!person || isYou)}
        className="mt-part"
      />
    )
  }

  function counts() {
    if (stats.error) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    if (stats.loading || home.isLoading) {
      return <p className="text-muted">Loading…</p>
    }
    return (
      <Reloading on={stats.changing}>
        <section className="page-card">
          <CardHeading>What was done</CardHeading>
          {total === 0 ? (
            emptyMessage()
          ) : (
            <ChoreCounts
              chores={namedChores}
              members={members}
              userId={user.id}
              person={person}
              query={period.query}
            />
          )}
        </section>
      </Reloading>
    )
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-group text-muted">Loading…</p>
    }
    const hasTotal = data && !stats.error && !home.isLoading && total > 0
    return (
      <div className="page-columns">
        <div className="page-side page-side-stays">
          <section className="page-card">
            <PersonPicker
              legend="Show chores of"
              members={members}
              userId={user.id}
              picked={person}
              onPick={pickPerson}
              className="mt-part"
            />
            <PeriodHeading state={period} />
            {/* Its line is always there, so the list under it on a phone does not move. */}
            <div className="min-h-6 text-muted">
              {hasTotal && (
                <Reloading on={stats.changing}>
                  <p>{totalText()}</p>
                </Reloading>
              )}
            </div>
          </section>
        </div>
        <div className="page-main">{counts()}</div>
      </div>
    )
  }

  return (
    <main className="page page-with-tabs">
      <AppHeader />
      <PageHeading heading={heading} back={`/history${listSearch(person, asked)}`}>
        How often
      </PageHeading>
      {content()}
    </main>
  )
}
