// Admin: the sheet over the chore list to add or edit a chore, so the place
// in the list stays. sheet: { mode: 'new', categoryId } (as text, '' for
// none) or { mode: 'edit', taskId }. The chore to edit comes from the list,
// so the sheet shows each save at once.

import LoadFailed from '../components/LoadFailed'
import Sheet from '../components/Sheet'
import EditChoreForm from './EditChoreForm'
import NewChoreForm from './NewChoreForm'

export default function ChoreSheet({ sheet, tasks, categories, onAdded, onSaved, onClose }) {
  const categoryList = categories.data?.categories ?? []
  const categoriesFailed = categories.error && (
    <LoadFailed
      title="The categories did not load, so the category can't be picked now."
      error={categories.error}
      onRetry={categories.reload}
    />
  )

  if (sheet.mode === 'new') {
    return (
      <Sheet title="Add a chore" onClose={onClose}>
        {categoriesFailed}
        <NewChoreForm categories={categoryList} categoryId={sheet.categoryId} onAdded={onAdded} />
      </Sheet>
    )
  }

  const task = tasks.find((candidate) => candidate.id === sheet.taskId)
  return (
    <Sheet title={task?.name ?? 'Edit chore'} onClose={onClose}>
      {!task && <p className="mt-4 text-lg">Not here. It may be archived.</p>}
      {task && categoriesFailed}
      {task && (
        <EditChoreForm key={task.id} task={task} categories={categoryList} onSaved={onSaved} />
      )}
    </Sheet>
  )
}
