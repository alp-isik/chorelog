// Admin: the sheet that moves the picked chores to one place, with the same question as the form of a chore.

import { useState } from 'react'
import { useIsGone } from '../browser/useIsGone'
import Form from '../components/Form'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { useHome } from '../rooms/useHome'
import { emptyChoreValues, PICK_PLACE, PICK_PLACE_OF_MANY } from './choreInput'
import { headingOf } from './chorePlaces'
import CategoriesFailed from './CategoriesFailed'
import { moveEdit, moveNote, namesOf } from './pickedEdits'
import { useChoreSave } from './useChoreSave'
import WhereField from './WhereField'

// chores: the picked chores. categories: from useFetch. onSend: see sendEdits in PickedChores.
export default function MovePickedSheet({ chores, categories, onSend, onClose }) {
  const home = useHome()
  const showPoints = useShowsPoints()
  const isGone = useIsGone()
  // The fields of the picked place, or null: the chores can come from many.
  const [place, setPlace] = useState(null)
  const values = { ...emptyChoreValues, ...place }
  const { error, saveError, setError, saving, mustPickPlace, saveChore } = useChoreSave(
    values,
    home,
  )
  const isForMany = chores.length > 1
  const mustPick = place === null || mustPickPlace
  const note = showPoints && !mustPick && moveNote(chores, values, home)
  const categoryList = categories.data?.categories ?? null

  function changePlace(field, value) {
    setError(null)
    setPlace((current) => ({ ...current, [field]: value }))
  }

  function handleMove() {
    const heading = headingOf(values, categoryList ?? [], home)
    const toText = (moved) =>
      `Moved ${namesOf(moved)}. ${moved.length === 1 ? 'It is' : 'They are'} under ${heading} now.`
    const send = ({ categoryId }) => {
      const picked = { ...place, categoryId: categoryId ?? '' }
      return onSend(
        chores.map((chore) => moveEdit(chore, picked, home)),
        toText,
        isGone,
      )
    }
    const body = { categoryId: values.categoryId, roomScope: values.roomScope }
    saveChore(body, send, `Could not move ${namesOf(chores)}.`)
  }

  return (
    <Sheet title={`Move ${namesOf(chores)}`} onClose={onClose}>
      <CategoriesFailed categories={categories} />
      <Form
        check={() => (mustPick ? (isForMany ? PICK_PLACE_OF_MANY : PICK_PLACE) : null)}
        error={saveError}
        setError={setError}
        onSubmit={handleMove}
        className="mt-4 space-y-5"
      >
        <WhereField
          values={values}
          onChange={changePlace}
          categories={categoryList}
          mustPick={mustPick}
          problem={error?.field === 'place' ? error.text : null}
          isForMany={isForMany}
        />
        {note && <p>{note}</p>}
        <div className="relative">
          <ErrorMessage text={error?.field ? null : error?.text} className="mb-2" />
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving ? 'Moving…' : 'Move'}
          </button>
        </div>
      </Form>
    </Sheet>
  )
}
