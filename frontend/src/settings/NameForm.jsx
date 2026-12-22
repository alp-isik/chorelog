// A name in its field, yours or the household's. "Save" shows beside it only after a
// change. The page gives this form the name as its key, so it starts fresh after a save.

import { useId, useState } from 'react'
import { useSave } from '../api/useSave'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

// emptyText: what to say to a name of only spaces. onSave gets the new name, saves it, and
// throws when it failed. It moves the focus on: "Save" goes away with the form.
export default function NameForm({ label, name: savedName, maxLength, emptyText, onSave }) {
  const [name, setName] = useState(savedName)
  const { error, setError, saving, save } = useSave()
  const errorId = useId()
  const trimmed = name.trim()

  function handleSubmit(event) {
    event.preventDefault()
    if (!trimmed) {
      setError({ field: 'name', text: emptyText })
      return
    }
    save(() => onSave(trimmed), `Could not save ${trimmed}.`)
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormField
            label={label}
            required
            maxLength={maxLength}
            errorId={error?.field === 'name' ? errorId : undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        {trimmed !== savedName && (
          <button type="submit" aria-disabled={saving} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-2" />
    </form>
  )
}
