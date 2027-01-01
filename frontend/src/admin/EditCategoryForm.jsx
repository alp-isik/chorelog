// Admin, in edit mode on Chores: the form to edit a group, with its picture and its name. The API
// calls a group a category. A change is saved too when the person stops editing or goes to another page.

import { useRef, useState } from 'react'
import { changedFields } from '../api/changedFields'
import { MAX_NAME } from '../api/limits'
import { useSave } from '../api/useSave'
import { useOnLeave } from '../browser/useOnLeave'
import CancelButton from '../components/CancelButton'
import Form from '../components/Form'
import PictureAndName from './PictureAndName'

function checkCategoryName(name) {
  return name.trim() ? null : { field: 'name', text: 'Give the group a name.' }
}

// onSave(changes) runs the API call, and throws when it failed. changes: only what changed.
export default function EditCategoryForm({ category, onSave, onSaved, onCancel }) {
  // What the API had when the form opened.
  const [before] = useState({ name: category.name, picture: category.picture ?? null })
  const [name, setName] = useState(before.name)
  const [picture, setPicture] = useState(before.picture)
  const { error, setError, saving, save } = useSave()
  // After a save or "Cancel" the form goes away too, and must not save again then.
  const isOver = useRef(false)
  const changes = changedFields(before, { name: name.trim(), picture })

  const check = () => checkCategoryName(name)

  async function handleSubmit() {
    if (await save(() => onSave(changes), `Could not save ${before.name}.`)) {
      isOver.current = true
      onSaved()
    }
  }

  function handleCancel() {
    isOver.current = true
    onCancel()
  }

  useOnLeave(() => {
    const isChanged = Object.keys(changes).length > 0
    if (isChanged && !check() && !saving && !isOver.current) {
      handleSubmit()
    }
  })

  return (
    <Form check={check} error={error} setError={setError} onSubmit={handleSubmit} className="py-1">
      <PictureAndName
        label={`New name for ${before.name}`}
        name={name}
        onName={setName}
        picture={picture}
        onPicture={setPicture}
        errorText={error?.text}
        isNameWrong={Boolean(error?.field)}
        required
        autoFocus
        maxLength={MAX_NAME}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
          Save
        </button>
        <CancelButton onCancel={handleCancel} saving={saving} />
      </div>
    </Form>
  )
}
