// Admin: add, rename and delete categories. A delete asks once more,
// because the chores in it move to "Other".

import { useState } from 'react'
import { apiRequest } from '../api'
import FormField from '../components/FormField'
import { MAX_CATEGORY_NAME } from './choreInput'

export default function CategoryManager({ categories, onChanged }) {
  const [error, setError] = useState(null)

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

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">Categories</h2>
      {categories.length === 0 && <p className="mt-2 text-muted">No categories yet.</p>}
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {categories.map((category) => (
          <CategoryRow
            key={`${category.id}-${category.name}`}
            category={category}
            onRename={(name) =>
              save(() =>
                apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: { name } }),
              )
            }
            onDelete={() =>
              save(() => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }))
            }
          />
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 font-bold text-danger">
          {error}
        </p>
      )}
      <AddCategoryForm
        onAdd={(name) => save(() => apiRequest('/categories', { method: 'POST', body: { name } }))}
      />
    </section>
  )
}

function CategoryRow({ category, onRename, onDelete }) {
  const [name, setName] = useState(category.name)
  const [confirming, setConfirming] = useState(false)
  const changed = name.trim() !== category.name

  function handleRename(event) {
    event.preventDefault()
    if (!name.trim()) {
      return
    }
    onRename(name.trim())
  }

  if (confirming) {
    return (
      <li className="py-3">
        <p>
          Delete <span className="font-bold">{category.name}</span>? Its chores move to Other.
        </p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={onDelete} className="button-outline">
            Delete
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="button-outline">
            Cancel
          </button>
        </div>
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
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {problem && (
          <p role="alert" className="mt-1 font-bold text-danger">
            {problem}
          </p>
        )}
      </div>
      <button type="submit" className="button-outline h-12">
        Add
      </button>
    </form>
  )
}
