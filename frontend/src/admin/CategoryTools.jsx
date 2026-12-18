// Admin, in edit mode on Chores: a category heading with rename and
// delete, and the form to add a category. A delete asks once more,
// because the chores in it move to "Other".

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { PencilIcon, TrashIcon } from '../components/icons'
import { useSave } from '../useSave'
import { MAX_CATEGORY_NAME } from './choreInput'

// onRename(name) and onDelete() run the API call, and throw when it failed.
// After a delete, the heading is gone: the part that draws it moves the focus
// on.
export function CategoryHeadingEditor({ category, onRename, onDelete }) {
  // 'show', 'rename' or 'delete'
  const [mode, setMode] = useState('show')
  const [name, setName] = useState(category.name)
  const { error, setError, saving, save } = useSave()
  const heading = useRef(null)
  const renameButton = useRef(null)
  const deleteButton = useRef(null)
  const errorId = useId()

  // The form or the question goes away: the focus goes back to the button
  // that opened it.
  function close(button) {
    flushSync(() => {
      setMode('show')
      setName(category.name)
      setError(null)
    })
    button.current.focus()
  }

  async function handleRename(event) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the category a name.')
      return
    }
    if (await save(() => onRename(name.trim()), `Could not rename ${category.name}.`)) {
      flushSync(() => setMode('show'))
      heading.current?.focus()
    }
  }

  if (mode === 'rename') {
    return (
      <form onSubmit={handleRename} className="py-1">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <FormField
              label={`New name for ${category.name}`}
              required
              autoFocus
              maxLength={MAX_CATEGORY_NAME}
              errorId={error ? errorId : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <button type="submit" aria-disabled={saving} className="button-outline h-12">
            Save
          </button>
          <button type="button" onClick={() => close(renameButton)} className="button-outline h-12">
            Cancel
          </button>
        </div>
        <ErrorMessage id={errorId} text={error} className="mt-1" />
      </form>
    )
  }

  if (mode === 'delete') {
    return (
      <>
        <ConfirmStep
          confirmLabel="Delete"
          danger
          onConfirm={() => save(onDelete, `Could not delete ${category.name}.`)}
          onCancel={() => close(deleteButton)}
        >
          Delete <span className="font-bold">{category.name}</span>? Its chores move to Other.
        </ConfirmStep>
        <ErrorMessage text={error} className="mt-2" />
      </>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <h2
        ref={heading}
        tabIndex={-1}
        className="min-w-0 flex-1 font-marker text-xl font-bold break-words"
      >
        {category.name}
      </h2>
      <button
        ref={renameButton}
        type="button"
        onClick={() => setMode('rename')}
        aria-label={`Rename ${category.name}`}
        title="Rename"
        className="button-icon"
      >
        <PencilIcon />
      </button>
      <button
        ref={deleteButton}
        type="button"
        onClick={() => setMode('delete')}
        aria-label={`Delete ${category.name}`}
        title="Delete"
        className="button-icon border-danger text-danger"
      >
        <TrashIcon />
      </button>
    </div>
  )
}

// onAdd(name) runs the API call, and throws when it failed.
export function AddCategoryForm({ onAdd }) {
  const [name, setName] = useState('')
  const { error, setError, saving, save } = useSave()
  const errorId = useId()

  async function handleAdd(event) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the category a name.')
      return
    }
    if (await save(() => onAdd(name.trim()), `Could not add ${name.trim()}.`)) {
      setName('')
    }
  }

  return (
    <form onSubmit={handleAdd} className="mt-8 flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <FormField
          label="New category"
          required
          maxLength={MAX_CATEGORY_NAME}
          errorId={error ? errorId : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <ErrorMessage id={errorId} text={error} className="mt-1" />
      </div>
      <button type="submit" aria-disabled={saving} className="button-outline h-12">
        Add
      </button>
    </form>
  )
}
