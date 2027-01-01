// A name in its field, yours or the household's. "Save" shows beside it only after a
// change, and a changed name is saved too when the person goes to another page.

import { useId } from 'react'
import { useSave } from '../api/useSave'
import { accountProblem } from '../auth/accountChecks'
import { useOnLeave } from '../browser/useOnLeave'
import Form from '../components/Form'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'
import { useSavedField } from './useSavedField'

// emptyText: what to say to a name with no letters. onSave gets the new name, saves it, and
// throws when it failed. It moves the focus on, as "Save" goes away.
export default function NameForm({ label, name: savedName, maxLength, emptyText, onSave }) {
  const [name, setName] = useSavedField(savedName)
  const { error, setError, saving, save } = useSave()
  const errorId = useId()
  const trimmed = name.trim()

  const check = () => (trimmed ? null : { field: 'name', text: emptyText })

  function handleSubmit() {
    return save(
      () => onSave(trimmed),
      'Could not save the name.',
      (saveError) => accountProblem(saveError, ['name']),
    )
  }

  useOnLeave(() => {
    if (trimmed && trimmed !== savedName && !saving) {
      handleSubmit()
    }
  })

  return (
    <Form check={check} error={error} setError={setError} onSubmit={handleSubmit}>
      {/* With large text, "Save" goes under the field, which keeps its room. */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-40">
          <FormField
            label={label}
            required
            maxLength={maxLength}
            errorId={error?.field === 'name' ? errorId : undefined}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              // Back to the saved name takes "Save" away, and the error would stay.
              setError(null)
            }}
          />
        </div>
        {trimmed !== savedName && (
          <button type="submit" aria-disabled={saving} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-2" />
    </Form>
  )
}
