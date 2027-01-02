// What the list in edit mode changes with one tap or a small form: archive chores and bring one back,
// and change or delete a category that people made.

import { apiRequest } from '../api/request'
import { archivedText, changedText } from './pickedEdits'

// archivedHere: from useArchivedHere. reloadAll(message) loads the chores and the categories again, and says
// what was done. onFocusLost moves the focus on when the focused button went away.
export function useListChanges({ archivedHere, reloadAll, onFocusLost }) {
  const { keep, giveBack, drop } = archivedHere

  // Runs one API call, then loads the lists again and says what happened. What is gone already
  // needs no change: then the API's text says that, and the answer is false. Any other error
  // throws, and the part with the button shows it (useSave).
  async function save(request, message) {
    try {
      await request()
    } catch (error) {
      if (error.status !== 404) {
        throw error
      }
      reloadAll(error.message)
      return false
    }
    reloadAll(message)
    return true
  }

  async function archive(task) {
    const isDone = await save(
      () => apiRequest(`/tasks/${task.id}/archive`, { method: 'PATCH' }),
      archivedText([task]),
    )
    if (isDone) {
      keep(task)
    } else {
      onFocusLost()
    }
  }

  // The picked ones together, all or none. One that is gone already leaves the list with the new data.
  async function archivePicked(tasks) {
    const body = { ids: tasks.map(({ id }) => id) }
    const { ids } = await apiRequest('/tasks/archive', { method: 'PATCH', body })
    const archived = tasks.filter(({ id }) => ids.includes(id))
    for (const task of archived) {
      keep(task)
    }
    reloadAll(changedText(tasks, archived, archivedText(archived)))
  }

  async function bringBack(task) {
    const isDone = await save(
      () => apiRequest(`/tasks/${task.id}/reactivate`, { method: 'PATCH' }),
      `Brought back ${task.name}.`,
    )
    if (isDone) {
      giveBack(task)
    } else {
      drop(task)
      onFocusLost()
    }
  }

  // changes: { name, picture }, only what changed.
  function saveCategory(category, changes) {
    return save(
      () => apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: changes }),
      changes.name ? `Renamed ${category.name} to ${changes.name}.` : `Saved ${category.name}.`,
    )
  }

  async function deleteCategory(category) {
    await save(
      () => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }),
      `Deleted ${category.name}. Its chores are under Other.`,
    )
    onFocusLost()
  }

  return { save, archive, archivePicked, bringBack, saveCategory, deleteCategory }
}
