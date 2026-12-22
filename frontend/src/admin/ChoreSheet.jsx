// Admin: the sheet over the chore list to add or edit a chore, so the place
// in the list stays. sheet: { mode: 'new', categoryId, name } (categoryId as
// text; both can be left out) or { mode: 'edit', taskId }. The chore to edit
// comes from the list, so the sheet shows each change of its options at once.

import Sheet from '../components/Sheet'
import LoadFailed from '../messages/LoadFailed'
import EditChoreForm from './EditChoreForm'
import NewChoreForm from './NewChoreForm'

// onAdded gets the new chore. onSaved gets the name of the saved one.
// onListChanged runs after a change in the chore's list to pick from.
export default function ChoreSheet({
  sheet,
  tasks,
  categories,
  onAdded,
  onSaved,
  onListChanged,
  onClose,
}) {
  const categoryList = categories.data?.categories ?? []
  const categoriesFailed = categories.error && (
    <LoadFailed
      title="The categories did not load, so the category can't be picked now."
      error={categories.error}
      onRetry={categories.reload}
    />
  )

  // Open at once, also while the categories load: a person starts with the name, and the
  // sheet keeps its height.
  if (sheet.mode === 'new') {
    return (
      <Sheet title="Add a chore" onClose={onClose}>
        {categoriesFailed}
        <NewChoreForm
          categories={categoryList}
          categoryId={sheet.categoryId ?? ''}
          name={sheet.name ?? ''}
          onAdded={onAdded}
        />
      </Sheet>
    )
  }

  // This form waits for them, so its category field shows the right one from the start.
  if (categories.loading) {
    return (
      <Sheet title="Edit chore" onClose={onClose}>
        <p className="mt-4 text-muted">Loading…</p>
      </Sheet>
    )
  }

  const task = tasks.find((candidate) => candidate.id === sheet.taskId)
  if (!task) {
    return (
      <Sheet title="Edit chore" onClose={onClose}>
        <p className="mt-4 text-lg">Not here. It may be archived.</p>
      </Sheet>
    )
  }
  return (
    <Sheet title={task.name} onClose={onClose}>
      {categoriesFailed}
      <EditChoreForm
        key={task.id}
        task={task}
        categories={categoryList}
        onSaved={onSaved}
        onListChanged={onListChanged}
      />
    </Sheet>
  )
}
