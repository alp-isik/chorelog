// Admin: add, rename and delete categories. A delete asks once more,
// because the chores in it move to "Other".

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { MAX_CATEGORY_NAME } from './choreInput'

export default function CategoryManager({ categories, onChanged }) {
  const [error, setError] = useState(null)
  const heading = useRef(null)

  // Runs one API call, then loads the lists again. Returns true on success.
  async function save(request) {
    setError(null)
    try {
      await request()
      onChanged()
      return true
    } catch (saveError) {
      setError(saveError.message)
      return false
    }
  }

  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the heading.
  async function saveRow(request) {
    if (await save(request)) {
      heading.current.focus()
    }
  }

  return (
    <section className="mt-12">
      <h2 ref={heading} tabIndex={-1} className="font-marker text-2xl font-bold">
        Categories
      </h2>
      {categories.length === 0 && <p className="mt-2 text-muted">No categories yet.</p>}
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {categories.map((category) => (
          <CategoryRow
            key={`${category.id}-${category.name}`}
            category={category}
            onRename={(name) =>
              saveRow(() =>
                apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: { name } }),
              )
            }
            onDelete={() =>
              saveRow(() => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }))
            }
          />
        ))}
      </ul>
      <ErrorMessage text={error} className="mt-3" />
      <AddCategoryForm
        onAdd={(name) => save(() => apiRequest('/categories', { method: 'POST', body: { name } }))}
      />
    </section>
  )
}

function CategoryRow({ category, onRename, onDelete }) {
  const [name, setName] = useState(category.name)
  const [confirming, setConfirming] = useState(false)
  const deleteButton = useRef(null)
  const changed = name.trim() !== category.name

  function handleRename(event) {
    event.preventDefault()
    if (!name.trim()) {
      return
    }
    onRename(name.trim())
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancelDelete() {
    flushSync(() => setConfirming(false))
    deleteButton.current.focus()
  }

  if (confirming) {
    return (
      <li className="py-3">
        <ConfirmStep confirmLabel="Delete" danger onConfirm={onDelete} onCancel={cancelDelete}>
          Delete <span className="font-bold">{category.name}</span>? Its chores move to Other.
        </ConfirmStep>
      </li>
    )
  }

  return (
    <li className="py-3">
      <form onSubmit={handleRename} className="flex items-center gap-2">
        <input
          required
          maxLength={MAX_CATEGORY_NAME}
          aria-label={`Name of category ${category.name}`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="field-input min-w-0 flex-1"
        />
        {changed ? (
          <button type="submit" className="button-outline h-11">
            Rename
          </button>
        ) : (
          <button
            ref={deleteButton}
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${category.name}`}
            className="button-outline h-11"
          >
            Delete
          </button>
        )}
      </form>
    </li>
  )
}

function AddCategoryForm({ onAdd }) {
  const [name, setName] = useState('')
  const [problem, setProblem] = useState(null)
  const problemId = useId()

  async function handleAdd(event) {
    event.preventDefault()
    if (!name.trim()) {
      setProblem('Give the category a name.')
      return
    }
    setProblem(null)
    const added = await onAdd(name.trim())
    if (added) {
      setName('')
    }
  }

  return (
    <form onSubmit={handleAdd} className="mt-4 flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <FormField
          label="New category"
          required
          maxLength={MAX_CATEGORY_NAME}
          errorId={problem ? problemId : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <ErrorMessage id={problemId} text={problem} className="mt-1" />
      </div>
      <button type="submit" className="button-outline h-12">
        Add
      </button>
    </form>
  )
}
