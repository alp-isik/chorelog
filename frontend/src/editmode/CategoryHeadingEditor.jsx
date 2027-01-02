// Admin, in edit mode on Chores: the heading of a category with edit and delete. A delete asks once
// more, because the chores in the category move to "Other".

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSave } from '../api/useSave'
import CategoryHeading from '../categories/CategoryHeading'
import ConfirmStep from '../components/ConfirmStep'
import { PencilIcon, TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import EditCategoryForm from './EditCategoryForm'

// level: see CategoryHeading. onSave(changes) and onDelete() run the API call, and throw when it failed. After a delete, the
// heading is gone: the part that draws it moves the focus on.
export default function CategoryHeadingEditor({ category, level, onSave, onDelete }) {
  // 'show', 'edit' or 'delete'
  const [mode, setMode] = useState('show')
  const { error, setError, save } = useSave()
  const heading = useRef(null)
  const editButton = useRef(null)
  const deleteButton = useRef(null)

  // The form or the question goes away: the focus goes back to the button that opened it.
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
    <CategoryHeading
      ref={heading}
      tabIndex={-1}
      level={level}
      name={category.name}
      picture={category.picture}
    >
      <div className="ml-auto flex gap-2">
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
    </CategoryHeading>
  )
}
