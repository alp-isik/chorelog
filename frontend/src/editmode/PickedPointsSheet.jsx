// Admin: the sheet that gives the picked chores the same points. A chore whose points all stand on its list
// stays as it is, and the sheet says so.

import { useId, useState } from 'react'
import { useSave } from '../api/useSave'
import { useIsGone } from '../browser/useIsGone'
import { pointsProblem } from '../chores/optionNames'
import Form from '../components/Form'
import FormField from '../components/FormField'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { useHome } from '../rooms/useHome'
import { POINTS_HELP } from './choreInput'
import { canSetPoints, namesOf, pointsEdit, pointsNote, pointsSavedText } from './pickedEdits'

// chores: the picked chores. onSend: see sendEdits in PickedChores.
export default function PickedPointsSheet({ chores, onSend, onClose }) {
  const home = useHome()
  const id = useId()
  const isGone = useIsGone()
  const { error, setError, saving, save } = useSave()
  const [points, setPoints] = useState('')
  const changing = chores.filter(canSetPoints)
  const note = pointsNote(chores, home)
  const title = `Points of ${namesOf(chores)}`

  if (changing.length === 0) {
    return (
      <Sheet title={title} onClose={onClose}>
        <p className="mt-4">{note}</p>
      </Sheet>
    )
  }

  function check() {
    const text = pointsProblem(points)
    return text && { field: 'points', text }
  }

  function handleSave() {
    const edits = changing.map((chore) => pointsEdit(chore, points, home))
    return save(
      () => onSend(edits, (changed) => pointsSavedText(changed, points), isGone),
      `Could not change the points of ${namesOf(changing)}.`,
    )
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSave}
        className="mt-4 space-y-5"
      >
        <div>
          <FormField
            label="Points"
            // Not a number field: there, "1,5" turns into 15 without a word.
            inputMode="numeric"
            autoComplete="off"
            required
            describedBy={`${id}-help`}
            field="points"
            error={error}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
          />
          <p id={`${id}-help`} className="mt-1 text-muted">
            {POINTS_HELP}
          </p>
        </div>
        <p>
          {note && `${note} `}
          {changing.some(({ priority }) => priority !== 'low') &&
            'The priority of a chore still counts on top. '}
          New points count for past logs too.
        </p>
        <div className="relative">
          <ErrorMessage text={error?.field ? null : error?.text} className="mb-2" />
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Form>
    </Sheet>
  )
}
