// Admin: the chore list in edit mode on Chores. Each chore has an edit
// pencil and an archive box. Each category has rename and delete, and ends
// with "Add a chore" with that category picked. The chips show all
// chores, the archived ones, the ones with no points, or the ones not done
// in a while (the oldest last log first). The add and edit forms open in a
// sheet over the list, so the place in the list stays.

import { useMemo, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { ArchiveIcon, PencilIcon, PlusIcon } from '../components/icons'
import CategoryHeading from '../tasks/CategoryHeading'
import { categoryPictures } from '../tasks/categoryPictures'
import { groupByCategory } from '../tasks/groupByCategory'
import { isJustCounted, pointsLabel } from '../tasks/points'
import { matchesSearch } from '../tasks/search'
import { byLastLog, lastDoneText } from '../tasks/time'
import { useFetch } from '../useFetch'
import { useSave } from '../useSave'
import AddMissingChore from './AddMissingChore'
import ArchivedChores from './ArchivedChores'
import { AddCategoryForm, CategoryHeadingEditor } from './CategoryTools'
import ChoreSheet from './ChoreSheet'

const VIEWS = [
  { id: 'all', name: 'All' },
  { id: 'archived', name: 'Archived' },
  { id: 'noPoints', name: 'No points' },
  { id: 'stale', name: 'Not done in a while' },
]

// [{ id, name, tasks }] like groupByCategory, with every category, also
// one with no chores, so it can be renamed, deleted or get its first chore.
// Until the categories have loaded, only the ones the chores use.
function editGroups(tasks, categories) {
  const groups = groupByCategory(tasks)
  if (!categories) {
    return groups
  }
  const named = categories.map(
    (category) => groups.find((group) => group.id === category.id) ?? { ...category, tasks: [] },
  )
  return [...named, ...groups.filter((group) => group.id === 'none')]
}

// initialSheet: a sheet to open at the start, or null (see ChoreSheet).
// onChanged loads the chores again, and gets a message when one says what
// was done. onMissingAdded gets the chore added from a search with no match.
// onFocusLost moves the focus on when the focused button went away with its
// row or heading.
export default function ChoreEditor({
  tasks,
  search,
  timeZone,
  isOwner,
  initialSheet,
  onChanged,
  onMissingAdded,
  onFocusLost,
}) {
  const categories = useFetch('/categories')
  const pictures = useMemo(
    () => (categories.data ? categoryPictures(categories.data.categories) : null),
    [categories.data],
  )
  const [view, setView] = useState('all')
  const [sheet, setSheet] = useState(initialSheet)

  // A change can change the chores and the categories: a deleted category
  // moves its chores to "Other".
  function reloadAll(message) {
    onChanged(message)
    categories.reload()
  }

  // Runs one API call, then loads the lists again and says what happened. What
  // is gone already needs no change: then the API's text says that. Any other
  // error throws, and the part with the button shows it (useSave).
  async function save(request, message) {
    try {
      await request()
    } catch (error) {
      if (error.status !== 404) {
        throw error
      }
      reloadAll(error.message)
      return
    }
    reloadAll(message)
  }

  async function archive(task) {
    await save(
      () => apiRequest(`/tasks/${task.id}/archive`, { method: 'PATCH' }),
      `Archived ${task.name}. It is under Archived.`,
    )
    onFocusLost()
  }

  function renameCategory(category, name) {
    return save(
      () => apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: { name } }),
      `Renamed ${category.name} to ${name}.`,
    )
  }

  async function deleteCategory(category) {
    await save(
      () => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }),
      `Deleted ${category.name}. Its chores are under Other.`,
    )
    onFocusLost()
  }

  async function addCategory(name) {
    try {
      await save(
        () => apiRequest('/categories', { method: 'POST', body: { name } }),
        `Added the category ${name}.`,
      )
    } catch (error) {
      // It may be saved, and only the answer got lost: then the list shows it.
      categories.reload()
      throw error
    }
  }

  // A slow save closes only its own sheet: the person may have closed it, and
  // type in the next one.
  function closeSheet(savedSheet) {
    setSheet((current) => (current === savedSheet ? null : current))
  }

  function handleAdded(task) {
    closeSheet(sheet)
    reloadAll(`Added ${task.name}.`)
  }

  function handleSaved(name) {
    closeSheet(sheet)
    onChanged(`Saved ${name}.`)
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
      return (
        <div className="mt-4">
          <p className="text-lg text-muted">No chores match.</p>
          {view === 'all' && <AddMissingChore name={search.trim()} onAdded={onMissingAdded} />}
        </div>
      )
    }

    return (
      <>
        {groups.map((group) => {
          // "Other" holds the chores with no category: it can't be renamed or deleted.
          const category = group.id === 'none' ? null : group
          return (
            <section key={group.id} className="mt-4">
              {category ? (
                <CategoryHeadingEditor
                  key={`${group.id}-${group.name}`}
                  category={category}
                  pictures={pictures}
                  onRename={(name) => renameCategory(category, name)}
                  onDelete={() => deleteCategory(category)}
                />
              ) : (
                <CategoryHeading name={group.name} pictures={pictures} />
              )}
              {rowsOf(group.tasks, pointsLabel)}
              {!filtering && (
                <AddChoreButton
                  category={category}
                  onClick={() =>
                    setSheet({ mode: 'new', categoryId: category ? String(category.id) : '' })
                  }
                />
              )}
            </section>
          )
        })}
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
      return <ArchivedChores search={search} isOwner={isOwner} save={save} />
    }
    if (view === 'stale') {
      const shownTasks = byLastLog(tasks.filter((task) => matchesSearch(task, search)))
      if (shownTasks.length === 0) {
        return <p className="mt-4 text-lg text-muted">No chores match.</p>
      }
      return (
        <div className="mt-4">
          {rowsOf(shownTasks, (task) => lastDoneText(task.lastLoggedAt, timeZone))}
        </div>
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
                onChange={() => setView(option.id)}
                className="sr-only"
              />
              {option.name}
            </label>
          ))}
        </div>
      </fieldset>
      {content()}
      {sheet && (
        <ChoreSheet
          sheet={sheet}
          tasks={tasks}
          categories={categories}
          onAdded={handleAdded}
          onSaved={handleSaved}
          onListChanged={() => onChanged()}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  )
}

function EditRow({ task, detail, onEdit, onArchive }) {
  const { error, saving, save } = useSave()

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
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
          onClick={() => save(onArchive, `Could not archive ${task.name}.`)}
          aria-disabled={saving}
          aria-label={`Archive ${task.name}`}
          title="Archive"
          className="button-icon"
        >
          <ArchiveIcon />
        </button>
      </div>
      <div className="relative">
        <ErrorMessage text={error} className="mt-2" />
      </div>
    </li>
  )
}

function AddChoreButton({ category, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={category ? `Add a chore to ${category.name}` : 'Add a chore'}
      className="button-outline mt-2 flex w-full items-center gap-1.5 border-dashed py-2"
    >
      <PlusIcon />
      Add a chore
    </button>
  )
}
