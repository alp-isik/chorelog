// The household's chores, grouped by category, with "Your usual" on top
// while all categories show. With no categories, an "All chores" heading
// under "Your usual" keeps the rest from looking like part of it. Buttons on
// top, folded away under one row, show all chores, the ones not done in a
// while (the oldest last log first), or one category.

import { useId, useState } from 'react'
import { FoldIcon } from '../components/icons'
import { useKeptState } from '../keptPlace'
import CategoryHeading from './CategoryHeading'
import ChoreRow from './ChoreRow'
import { groupByCategory } from './groupByCategory'
import { useCategoryPictures } from './useCategoryPictures'
import { byLastLog } from './time'
import { useToday } from './useToday'

// usualTasks: your usual chores, in their order. They show twice: on top, and
// in their category. user: the person who looks. onLogged gets the API's
// answer to a log. onListChanged loads the list again: someone added an option
// in the log sheet, or a chore turned out to be gone.
export default function ChoreList({ tasks, usualTasks, user, onLogged, onUndone, onListChanged }) {
  // 'all', 'stale' (not done in a while), or the id of a group.
  const [view, setView] = useKeptState('view', 'all')
  const todayKey = useToday(user.group.timeZone)
  const pictures = useCategoryPictures()
  const rowProps = { user, todayKey, onLogged, onUndone, onListChanged }

  const groups = groupByCategory(tasks)
  const views = [
    { id: 'all', name: 'All' },
    { id: 'stale', name: 'Not done in a while' },
    ...(groups.length > 1 ? groups : []),
  ]
  // A picked category that is gone after a reload shows all of them again.
  const picked = views.find((item) => item.id === view) ?? views[0]
  const shownGroups = picked.id === 'all' ? groups : [picked]
  const showUsual = picked.id === 'all' && usualTasks.length > 0
  // With no categories at all, an "Other" heading says nothing.
  const hasCategories = groups.length > 1 || groups[0].id !== 'none'

  return (
    <div className="mt-3 space-y-3">
      {tasks.length > 1 && <ViewPicker views={views} picked={picked} onPick={setView} />}
      {showUsual && (
        <section>
          <CategoryHeading name="Your usual" pictures={pictures} />
          <ChoreRows tasks={usualTasks} rowProps={rowProps} />
        </section>
      )}
      {picked.id === 'stale' && <StaleChores tasks={tasks} rowProps={rowProps} />}
      {picked.id !== 'stale' &&
        shownGroups.map((group) => (
          <section key={group.id}>
            {hasCategories && <CategoryHeading name={group.name} pictures={pictures} />}
            {!hasCategories && showUsual && (
              <CategoryHeading name="All chores" pictures={pictures} />
            )}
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
  const order = byLastLog(
    tasks.map(({ id, lastLoggedAt }) => ({
      id,
      lastLoggedAt: loggedAtStart.has(id) ? loggedAtStart.get(id) : lastLoggedAt,
    })),
  )
  return (
    <section>
      <h2 className="font-marker text-xl font-bold">Not done in a while</h2>
      <ChoreRows
        tasks={order.map(({ id }) => tasks.find((task) => task.id === id))}
        rowProps={rowProps}
        showLastDone
      />
    </section>
  )
}

// A fold: a row that says what shows, and a chevron at the side. A tap opens
// the buttons, which wrap onto more lines. They stay open after a pick, so you
// can look through them one by one.
function ViewPicker({ views, picked, onPick }) {
  const [open, setOpen] = useKeptState('viewsOpen', false)
  const buttonsId = useId()

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={buttonsId}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left font-marker text-xl font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
      >
        <span className="min-w-0 break-words">Show: {picked.name}</span>
        <FoldIcon open={open} />
      </button>
      <fieldset id={buttonsId} hidden={!open} className="mt-2">
        <legend className="sr-only">Show chores</legend>
        <div className="flex flex-wrap gap-1.5">
          {views.map((view) => (
            <label key={view.id} className="choice max-w-full px-2.5 py-1 font-marker break-words">
              <input
                type="radio"
                name="view"
                checked={picked.id === view.id}
                onChange={() => onPick(view.id)}
                className="sr-only"
              />
              {view.name}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
