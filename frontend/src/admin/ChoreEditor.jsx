// Admin: the chore list in edit mode on Chores. Each chore has an edit
// pencil and an archive box. Each category has rename and delete, and ends
// with "+ Add a chore" with that category picked. The chips show all
// chores, the archived ones, the ones with no points, or the ones not done
// in a while (the oldest last log first). The add and edit forms open in a
// sheet over the list, so the place in the list stays.

import { useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import StatusMessage from '../components/StatusMessage'
import { ArchiveIcon, PencilIcon } from '../components/icons'
import { groupByCategory } from '../tasks/groupByCategory'
import { isJustCounted, pointsLabel } from '../tasks/points'
import { matchesSearch } from '../tasks/search'
import { lastDoneText } from '../tasks/time'
import { useFetch } from '../useFetch'
import ArchivedChores from './ArchivedChores'
import { AddCategoryForm, CategoryHeadingEditor } from './CategoryTools'
import ChoreSheet from './ChoreSheet'

const VIEWS = [
  { id: 'all', name: 'All' },
  { id: 'archived', name: 'Archived' },
  { id: 'noPoints', name: 'No points' },
  { id: 'stale', name: 'Not done in a while' },
]

// [{ id, name, category, tasks }]: every category, also one with no chores,
// so it can be renamed, deleted or get its first chore, then "Other" for
// the chores with no category. Until the categories have loaded, only the
// ones the chores use.
function editGroups(tasks, categories) {
  if (!categories) {
    return groupByCategory(tasks).map((group) => ({
      ...group,
      category: group.id === 'none' ? null : { id: group.id, name: group.name },
    }))
  }
  const groups = categories.map((category) => ({
    id: category.id,
    name: category.name,
    category,
    tasks: tasks.filter((task) => task.category?.id === category.id),
  }))
  const other = tasks.filter((task) => !task.category)
  if (other.length > 0) {
    groups.push({ id: 'none', name: 'Other', category: null, tasks: other })
  }
  return groups
}

// Never logged first, then the oldest last log. Same times keep the list's order.
function byLastLog(tasks) {
  const time = (task) => (task.lastLoggedAt ? new Date(task.lastLoggedAt).getTime() : -Infinity)
  return [...tasks].sort((a, b) => time(a) - time(b))
}

// initialSheet: a sheet to open at the start, or null (see ChoreSheet).
// onChanged loads the chores again. onFocusLost moves the focus on when the
// focused button went away with its row or heading.
export default function ChoreEditor({
  tasks,
  search,
  isOwner,
  initialSheet,
  onChanged,
  onFocusLost,
}) {
  const categories = useFetch('/categories')
  const [view, setView] = useState('all')
  const [sheet, setSheet] = useState(initialSheet)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState(null)

  // A change can change the chores and the categories: a deleted category
  // moves its chores to "Other".
  function reloadAll(message) {
    setStatus(message)
    onChanged()
    categories.reload()
  }

  // Runs one API call, then loads the lists again and says what happened.
  // Returns true when it worked.
  async function save(request, message) {
    setError(null)
    setStatus(null)
    try {
      await request()
    } catch (saveError) {
      setError(saveError.message)
      return false
    }
    reloadAll(message)
    return true
  }

  async function archive(task) {
    const archived = await save(
      () => apiRequest(`/tasks/${task.id}/archive`, { method: 'PATCH' }),
      `Archived ${task.name}. It is under Archived.`,
    )
    if (archived) {
      onFocusLost()
    }
  }

  function renameCategory(category, name) {
    return save(
      () => apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: { name } }),
      `Renamed ${category.name} to ${name}.`,
    )
  }

  async function deleteCategory(category) {
    const deleted = await save(
      () => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }),
      `Deleted ${category.name}. Its chores are under Other.`,
    )
    if (deleted) {
      onFocusLost()
    }
  }

  function addCategory(name) {
    return save(
      () => apiRequest('/categories', { method: 'POST', body: { name } }),
      `Added the category ${name}.`,
    )
  }

  // The last message is about another view: it goes.
  function pickView(id) {
    setView(id)
    setStatus(null)
    setError(null)
  }

  function handleAdded(task) {
    setSheet(null)
    reloadAll(`Added ${task.name}.`)
  }

  function rowsOf(shownTasks, detail) {
    return (
      <ul className="divide-y-2 divide-ink/15">
        {shownTasks.map((task) => (
          <EditRow
            key={task.id}
            task={task}
            detail={detail(task)}
            onEdit={() => setSheet({ mode: 'edit', taskId: task.id })}
            onArchive={() => archive(task)}
          />
        ))}
      </ul>
    )
  }

  function groupedList() {
    const filtering = search.trim() !== '' || view === 'noPoints'
    const shownTasks = tasks.filter(
      (task) => matchesSearch(task, search) && (view !== 'noPoints' || isJustCounted(task)),
    )
    let groups = editGroups(shownTasks, categories.data?.categories)
    if (filtering) {
      groups = groups.filter((group) => group.tasks.length > 0)
    }
    if (filtering && groups.length === 0) {
      return <p className="mt-4 text-muted">No chores match.</p>
    }

    return (
      <>
        {groups.map((group) => (
          <section key={group.id} className="mt-4">
            {group.category ? (
              <CategoryHeadingEditor
                key={`${group.id}-${group.name}`}
                category={group.category}
                onRename={(name) => renameCategory(group.category, name)}
                onDelete={() => deleteCategory(group.category)}
              />
            ) : (
              <h2 className="font-marker text-xl font-bold">{group.name}</h2>
            )}
            {rowsOf(group.tasks, pointsLabel)}
            {!filtering && (
              <AddChoreButton
                category={group.category}
                onClick={() =>
                  setSheet({ mode: 'new', categoryId: String(group.category?.id ?? '') })
                }
              />
            )}
          </section>
        ))}
        {groups.length === 0 && (
          <AddChoreButton
            category={null}
            onClick={() => setSheet({ mode: 'new', categoryId: '' })}
          />
        )}
        {!filtering && <AddCategoryForm onAdd={addCategory} />}
      </>
    )
  }

  function content() {
    if (view === 'archived') {
      return <ArchivedChores search={search} isOwner={isOwner} onChanged={reloadAll} />
    }
    if (view === 'stale') {
      const shownTasks = byLastLog(tasks.filter((task) => matchesSearch(task, search)))
      if (shownTasks.length === 0) {
        return <p className="mt-4 text-muted">No chores match.</p>
      }
      return (
        <div className="mt-4">{rowsOf(shownTasks, (task) => lastDoneText(task.lastLoggedAt))}</div>
      )
    }
    return groupedList()
  }

  return (
    <div className="mt-3">
      <fieldset>
        <legend className="sr-only">Show</legend>
        <div className="flex flex-wrap gap-1.5">
          {VIEWS.map((option) => (
            <label key={option.id} className="choice max-w-full px-2.5 py-1 font-marker">
              <input
                type="radio"
                name="edit-view"
                checked={view === option.id}
                onChange={() => pickView(option.id)}
                className="sr-only"
              />
              {option.name}
            </label>
          ))}
        </div>
      </fieldset>
      <StatusMessage text={status} className="mt-3" />
      <ErrorMessage text={error} className="mt-3" />
      {content()}
      {sheet && (
        <ChoreSheet
          sheet={sheet}
          tasks={tasks}
          categories={categories}
          onAdded={handleAdded}
          onSaved={onChanged}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  )
}

function EditRow({ task, detail, onEdit, onArchive }) {
  return (
    <li className="flex items-center gap-2 py-2">
      <span className="min-w-0 flex-1">
        <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
        <span className="block text-muted">{detail}</span>
      </span>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${task.name}`}
        title="Edit"
        className="button-icon"
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        onClick={onArchive}
        aria-label={`Archive ${task.name}`}
        title="Archive"
        className="button-icon"
      >
        <ArchiveIcon />
      </button>
    </li>
  )
}

function AddChoreButton({ category, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={category ? `Add a chore to ${category.name}` : 'Add a chore'}
      className="button-outline mt-2 w-full border-dashed py-2 text-left"
    >
      + Add a chore
    </button>
  )
}
