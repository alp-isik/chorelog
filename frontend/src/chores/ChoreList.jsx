// The household's chores, grouped by category, with "Your usual" on top
// while all categories show, or "Usual at home" in the first days of a person. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. view: what
// "Show" picked (ListTools.jsx): all chores, the ones not done in a while
// (the oldest last log first, and the never logged ones at the end), or one category.

import { useState } from 'react'
import CategoryHeading from '../categories/CategoryHeading'
import { groupByCategory } from '../categories/groupByCategory'
import { byLastLog } from '../time/time'
import { useToday } from '../time/useToday'
import ChoreRow from './ChoreRow'
import NeverLoggedHeading from './NeverLoggedHeading'

// usualTasks: your usual chores, in their order. They show twice: on top, and
// in their category. usualIsYours: false while the household's chores fill them up. user: the person who looks. onLogged gets the API's
// answer to a log. onListChanged loads the list again: someone added an option
// in the log sheet, or a chore turned out to be gone. newTaskId: a chore that was added just
// now, or null. Its row comes into view, and then onNewShown runs.
// view: 'all', 'stale' (not done in a while), or the id of a group.
export default function ChoreList({
  tasks,
  usualTasks,
  usualIsYours,
  view,
  user,
  onLogged,
  onUndone,
  onListChanged,
  newTaskId,
  onNewShown,
}) {
  const todayKey = useToday(user.group.timeZone)
  const rowProps = { user, todayKey, onLogged, onUndone, onListChanged, newTaskId, onNewShown }

  const groups = groupByCategory(tasks)
  const isStale = view === 'stale'
  // A picked category that is gone after a reload shows all of them again.
  const pickedGroup = groups.length > 1 ? groups.find((group) => group.id === view) : undefined
  const shownGroups = pickedGroup ? [pickedGroup] : groups
  const showUsual = !isStale && !pickedGroup && usualTasks.length > 0
  // With no categories at all, an "Other" heading says nothing.
  const hasCategories = groups.length > 1 || groups[0].id !== 'none'

  return (
    <div className="mt-1 space-y-3">
      {showUsual && (
        <section>
          <CategoryHeading
            name={usualIsYours ? 'Your usual' : 'Usual at home'}
            picture="your-usual"
          />
          <ChoreRows tasks={usualTasks} rowProps={rowProps} />
        </section>
      )}
      {isStale && <StaleChores tasks={tasks} rowProps={rowProps} />}
      {!isStale &&
        shownGroups.map((group) => (
          <section key={group.id}>
            {pickedGroup && <h2 className="sr-only">{group.name}</h2>}
            {hasCategories && !pickedGroup && (
              <CategoryHeading name={group.name} picture={group.picture} />
            )}
            {!hasCategories && showUsual && <CategoryHeading name="All chores" />}
            <ChoreRows tasks={group.tasks} rowProps={rowProps} />
          </section>
        ))}
    </div>
  )
}

// showLastDone: "Last done 12 days ago" on the line of the points.
function ChoreRows({ tasks, rowProps, showLastDone = false }) {
  return (
    <ul className="divide-y-2 divide-ink/15">
      {tasks.map((task) => (
        <ChoreRow key={task.id} task={task} showLastDone={showLastDone} {...rowProps} />
      ))}
    </ul>
  )
}

// The order is the one from when the list opened: a log here moves no row.
function StaleChores({ tasks, rowProps }) {
  const [loggedAtStart] = useState(() => new Map(tasks.map((task) => [task.id, task.lastLoggedAt])))
  const { logged, neverLogged } = byLastLog(
    tasks.map(({ id, lastLoggedAt }) => ({
      id,
      lastLoggedAt: loggedAtStart.has(id) ? loggedAtStart.get(id) : lastLoggedAt,
    })),
  )
  const tasksOf = (order) => order.map(({ id }) => tasks.find((task) => task.id === id))
  return (
    <section>
      {/* On screen, the pick at the top of the page says it. */}
      <h2 className="sr-only">Not done in a while</h2>
      {logged.length > 0 && <ChoreRows tasks={tasksOf(logged)} rowProps={rowProps} showLastDone />}
      {neverLogged.length > 0 && (
        <>
          <NeverLoggedHeading />
          <ChoreRows tasks={tasksOf(neverLogged)} rowProps={rowProps} />
        </>
      )}
    </section>
  )
}
