// Admin: the sheet over the chore list to add or edit a chore, so the place in the list stays.
//
// sheet: { mode: 'new', name, category, place } or { mode: 'edit', choreId }. What a new chore
// starts with can be left out (see NewChoreForm). chores: the chores of the list. The one to edit comes
// from it, so the sheet knows when it is gone.

import Sheet from '../components/Sheet'
import EditChoreForm from './EditChoreForm'
import CategoriesFailed from './CategoriesFailed'
import NewChoreForm from './NewChoreForm'

// onAdded: see NewChoreForm. onSaved, onDeleted: see EditChoreForm.
// onListChanged loads the chores again. timeZone: the household's.
export default function ChoreSheet({
  sheet,
  chores,
  timeZone,
  categories,
  onAdded,
  onSaved,
  onDeleted,
  onListChanged,
  onClose,
}) {
  const categoryList = categories.data?.categories ?? null

  // Open at once, also while the categories load: a person starts with the name, and the
  // sheet keeps its height. full: an idea can fill in a list, and must stay under the finger.
  if (sheet.mode === 'new') {
    return (
      <Sheet full keepsFooter title="Add a chore" onClose={onClose}>
        <CategoriesFailed categories={categories} />
        <NewChoreForm
          categories={categoryList}
          category={sheet.category ?? null}
          place={sheet.place}
          name={sheet.name ?? ''}
          chores={chores}
          onAdded={onAdded}
        />
      </Sheet>
    )
  }

  // This form waits for them, so its place shows the right one from the start.
  if (categories.loading) {
    return (
      <Sheet title="Edit chore" onClose={onClose}>
        <p className="mt-4 text-muted">Loading…</p>
      </Sheet>
    )
  }

  const chore = chores.find((candidate) => candidate.id === sheet.choreId)
  if (!chore) {
    return (
      <Sheet title="Edit chore" onClose={onClose}>
        <p className="mt-4 text-lg">Not here. It may be archived.</p>
      </Sheet>
    )
  }
  return (
    <Sheet keepsFooter title={chore.name} onClose={onClose}>
      <CategoriesFailed categories={categories} />
      <EditChoreForm
        key={chore.id}
        chore={chore}
        timeZone={timeZone}
        categories={categoryList}
        onSaved={onSaved}
        onDeleted={onDeleted}
        onListChanged={onListChanged}
      />
    </Sheet>
  )
}
