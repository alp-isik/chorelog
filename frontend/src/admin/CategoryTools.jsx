// Admin, in edit mode on Chores: a category heading with edit and delete, and
// the form to add a category. Both forms have the name and the picture. A
// delete asks once more, because the chores in it move to "Other".

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { changedFields } from '../api/changedFields'
import { useSave } from '../api/useSave'
import CategoryHeading from '../categories/CategoryHeading'
import ConfirmStep from '../components/ConfirmStep'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { PencilIcon, TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import CategoryPicture from './CategoryPicture'
import { MAX_CATEGORY_NAME } from './choreInput'

function checkCategoryName(name) {
  return name.trim() ? null : { field: 'name', text: 'Give the category a name.' }
}

// onSave(changes) and onDelete() run the API call, and throw when it failed.
// After a delete, the heading is gone: the part that draws it moves the focus
// on. isNew: it was added just now. The list goes by the names, so it can stand far from the
// form: it comes into view, with the focus. onShown runs then, so that happens once.
export function CategoryHeadingEditor({ category, isNew, onShown, onSave, onDelete }) {
  // 'show', 'edit' or 'delete'
  const [mode, setMode] = useState('show')
  const { error, setError, save } = useSave()
  const heading = useRef(null)
  const editButton = useRef(null)
  const deleteButton = useRef(null)

  const handleNew = useEffectEvent(() => {
    heading.current.focus({ preventScroll: true })
    heading.current.scrollIntoView({ block: 'center' })
    onShown()
  })

  useEffect(() => {
    if (isNew) {
      handleNew()
    }
  }, [isNew])

  // The form or the question goes away: the focus goes back to the button
  // that opened it.
  function close(button) {
    flushSync(() => {
      setMode('show')
      setError(null)
    })
    button.current.focus()
  }

  function handleSaved() {
    flushSync(() => setMode('show'))
    // Not there after a slow save, when the person left the page.
    heading.current?.focus()
  }

  if (mode === 'edit') {
    return (
      <EditCategoryForm
        category={category}
        onSave={onSave}
        onSaved={handleSaved}
        onCancel={() => close(editButton)}
      />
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
        <ErrorMessage text={error?.text} className="mt-2" />
      </>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <CategoryHeading
        ref={heading}
        tabIndex={-1}
        name={category.name}
        picture={category.picture}
      />
      <button
        ref={editButton}
        type="button"
        onClick={() => setMode('edit')}
        aria-label={`Edit ${category.name}`}
        title="Edit"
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

function EditCategoryForm({ category, onSave, onSaved, onCancel }) {
  // What the API had when the form opened.
  const [before] = useState({ name: category.name, picture: category.picture ?? null })
  const [name, setName] = useState(before.name)
  const [picture, setPicture] = useState(before.picture)
  const { error, setError, saving, save } = useSave()
  const errorId = useId()

  const check = () => checkCategoryName(name)

  async function handleSubmit() {
    const changes = changedFields(before, { name: name.trim(), picture })
    if (await save(() => onSave(changes), `Could not save ${before.name}.`)) {
      onSaved()
    }
  }

  return (
    <Form check={check} error={error} setError={setError} onSubmit={handleSubmit} className="py-1">
      {/* With large text, the name goes under the picture. */}
      <div className="flex flex-wrap items-end gap-2">
        <CategoryPicture name={name} picked={picture} onPick={setPicture} />
        <div className="min-w-0 flex-1 basis-40">
          <FormField
            label={`New name for ${before.name}`}
            required
            autoFocus
            maxLength={MAX_CATEGORY_NAME}
            errorId={error?.field ? errorId : undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
          Save
        </button>
        <button type="button" onClick={onCancel} className="button-outline px-4">
          Cancel
        </button>
      </div>
    </Form>
  )
}

// onAdd({ name, picture }) runs the API call, and throws when it failed.
export function AddCategoryForm({ onAdd }) {
  const [name, setName] = useState('')
  const [picture, setPicture] = useState(null)
  const { error, setError, saving, save } = useSave()
  const errorId = useId()

  const check = () => checkCategoryName(name)

  async function handleAdd() {
    const added = { name: name.trim(), picture }
    if (await save(() => onAdd(added), `Could not add ${added.name}.`)) {
      setName('')
      setPicture(null)
    }
  }

  return (
    <Form check={check} error={error} setError={setError} onSubmit={handleAdd} className="mt-8">
      <div className="flex flex-wrap items-end gap-2">
        <CategoryPicture name={name} picked={picture} onPick={setPicture} />
        <div className="min-w-0 flex-1 basis-32">
          <FormField
            label="New category"
            required
            maxLength={MAX_CATEGORY_NAME}
            errorId={error?.field ? errorId : undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button type="submit" aria-disabled={saving} className="button-outline h-12">
          Add
        </button>
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
    </Form>
  )
}
