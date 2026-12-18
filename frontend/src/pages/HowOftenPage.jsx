// How often each chore was done, opened from Stats: for everyone or for one
// person, in a period (the heading, a list to pick from). The chores stand most
// first. Both picks are in the address (?person=2&period=month). The page opens
// on the period that this person picked last on this phone. A tap on a chore
// opens its page (ChoreStatsPage). The API counts the chores (GET /stats), with
// the days in the household's time zone.

import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PageHeading from '../components/PageHeading'
import Reloading from '../components/Reloading'
import { useKeptScroll } from '../keptPlace'
import PersonPicker from '../people/PersonPicker'
import { personSearch, usePerson } from '../people/usePerson'
import PeriodHeading from '../period/PeriodHeading'
import { PERIOD_HEADINGS, usePeriod } from '../period/period'
import ChoreCounts from '../stats/ChoreCounts'
import { EMPTY_TEXTS, choresDoneText, comparisonText, personEmptyText } from '../stats/words'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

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
  const household = useFetch('/group')
  const members = household.data?.group.members
  const [person, pickPerson] = usePerson(members)
  const period = usePeriod(PERIOD_HEADINGS, user.group.timeZone, {
    rememberAs: 'chorelog.howOften',
    userId: user.id,
  })
  const stats = useFetch(`/stats?${period.query}`)
  useKeptScroll(!household.loading && !stats.loading)

  // The old numbers stay on screen while a new period loads, so the texts
  // follow the data, not the picked period.
  const { data } = stats
  const chores = data && !stats.error ? choresOf(data.chores, person) : []
  const total = chores.reduce((sum, chore) => sum + chore.times, 0)

  function emptyMessage() {
    const isYou = person === user.id
    const name = members.find((member) => member.id === person)?.username
    return (
      <div className="mt-4">
        <p className="text-lg break-words text-muted">
          {person ? personEmptyText(name, isYou, data.period) : EMPTY_TEXTS[data.period]}
        </p>
        {(!person || isYou) && (
          <Link to="/" className="button-outline mt-3 inline-block">
            Log a chore
          </Link>
        )}
      </div>
    )
  }

  function counts() {
    if (stats.error) {
      return <LoadFailed error={stats.error} onRetry={stats.reload} />
    }
    if (stats.loading) {
      return <p className="mt-4 text-muted">Loading…</p>
    }
    if (total === 0) {
      return <Reloading on={stats.changing}>{emptyMessage()}</Reloading>
    }
    return (
      <Reloading on={stats.changing}>
        {!person && data.previous && (
          <p className={`text-muted ${data.period === 'range' ? 'mt-2' : ''}`}>
            {comparisonText(data, total)}
          </p>
        )}
        <ChoreCounts
          chores={chores}
          members={members}
          userId={user.id}
          person={person}
          query={period.query}
        />
      </Reloading>
    )
  }

  function content() {
    if (household.error) {
      return <LoadFailed error={household.error} onRetry={household.reload} />
    }
    if (household.loading) {
      return <p className="mt-4 text-muted">Loading…</p>
    }
    return (
      <>
        <PersonPicker
          legend="Show chores of"
          members={members}
          userId={user.id}
          picked={person}
          onPick={pickPerson}
        />
        <PeriodHeading state={period} label="Show stats for">
          {total > 0 && (
            <span className={`text-muted ${stats.changing ? 'reloading-old' : ''}`}>
              {choresDoneText(total)}
            </span>
          )}
        </PeriodHeading>
        {counts()}
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader />
      <PageHeading heading={heading} back={`/stats${personSearch(person)}`}>
        How often
      </PageHeading>
      {content()}
    </main>
  )
}
