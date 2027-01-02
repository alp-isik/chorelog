// Admin: the form to edit an active chore, in the sheet on Chores. The
// fields save with one "Save", which closes the sheet. The names on its list
// change in a sheet of their own, which opens over the form. Archive is on the chore's row.
// A chore that nobody ever logged can be deleted here: there is no history to keep.

import { useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { followsChore } from '../chores/chorePoints'
import { pointsFieldOf, totalWithRooms, usesOwnPoints } from '../chores/choreTotal'
import Form from '../components/Form'
import ChangeNamesSheet from '../logsheet/ChangeNamesSheet'
import { listHasKinds } from '../logsheet/nameOrder'
import ErrorMessage from '../messages/ErrorMessage'
import { useHome } from '../rooms/useHome'
import ChoreFields, { MembersAddField } from './ChoreFields'
import {
  POINTS_HELP,
  PICK_PLACE,
  ROOM_POINTS_HELP,
  changedChoreFields,
  checkChore,
  editBody,
  choreValues,
} from './choreInput'
import { newHeadingOf } from './chorePlaces'
import TakeOut from './TakeOut'
import { useChoreSave } from './useChoreSave'

// The line under the points, or null when only the list has points.
function pointsHelp(values, hasOptions, pointsField) {
  if (!usesOwnPoints(values, hasOptions)) {
    return null
  }
  if (hasOptions) {
    return 'For a log without a pick, and for each name without points of its own.'
  }
  return pointsField === 'roomPoints' ? ROOM_POINTS_HELP : POINTS_HELP
}

// What a save does to the logs that are there. The old logs of a home from before its rooms have none.
function pastLogsText(values, chore, pointsField) {
  // They count with the points for one room, also when the chore is of no room now. A move to one
  // room drops those.
  const isOfOneRoom = ['kind', 'room'].includes(values.roomScope)
  const oldPoints = chore.roomPoints ?? null
  if (isOfOneRoom && oldPoints !== null && oldPoints !== Number(values.basePoints)) {
    return 'Past logs change too: each room in them gives these points.'
  }
  return pointsField === 'roomPoints'
    ? 'New points count for past logs too, but not for logs from before you added rooms. A new priority counts for all logs.'
    : 'New points or a new priority count for past logs too.'
}

// The names on the list with the points they get from the ones typed so far. A name
// under a kind with points of its own keeps those.
function optionsWithTyped(chore, basePoints) {
  return chore.options.map((option) => {
    return followsChore(chore, option) ? { ...option, points: basePoints } : option
  })
}

// categories: null when they did not load. onSaved gets the name after "Save", and the heading that
// the chore stands under now, when it moved to another one.
// onDeleted: after "Delete this chore".
// onListChanged loads the chores again: a name on the list changed, or the chore turned out to be
// gone.
export default function EditChoreForm({
  chore,
  timeZone,
  categories,
  onSaved,
  onDeleted,
  onListChanged,
}) {
  const home = useHome()
  const [values, setValues] = useState(() => choreValues(chore))
  // What the API had when the form opened.
  const [before] = useState(() => editBody(values, chore.hasOptions, 'basePoints'))
  const [namesOpen, setNamesOpen] = useState(false)
  const { error, saveError, setError, saving, mustPickPlace, clearPlaceError, saveChore } =
    useChoreSave(values, home, chore.roomId)
  const deletion = useSave()

  function changeValue(field, value) {
    clearPlaceError(field)
    setValues((current) => ({ ...current, [field]: value }))
  }

  // Its own category shows also when the list of them did not load.
  const knownCategories = categories ?? (chore.category ? [chore.category] : [])
  const pointsField = pointsFieldOf(values, home)
  const options = chore.hasOptions ? optionsWithTyped(chore, values[pointsField]) : null
  const check = () =>
    mustPickPlace
      ? PICK_PLACE
      : checkChore(values, usesOwnPoints(values, chore.hasOptions) ? pointsField : null)

  async function sendEdit(body) {
    try {
      await apiRequest(`/chores/${chore.id}`, {
        method: 'PATCH',
        body: changedChoreFields(before, body),
      })
    } catch (failed) {
      // The list loads again, and then the sheet says that the chore is gone.
      if (failed.status === 404) {
        onListChanged()
      }
      throw failed
    }
    onSaved(body.name, newHeadingOf(choreValues(chore), values, knownCategories, home))
  }

  function handleSave() {
    const body = editBody(values, chore.hasOptions, pointsField)
    saveChore(body, sendEdit, `Could not save ${body.name}.`)
  }

  function handleDelete() {
    return deletion.save(async () => {
      try {
        await apiRequest(`/chores/${chore.id}`, { method: 'DELETE' })
      } catch (failed) {
        // Somebody logged or deleted it meanwhile.
        if (failed.status !== 404) {
          onListChanged()
          throw failed
        }
      }
      onDeleted(chore.name)
    }, `Could not delete ${chore.name}.`)
  }

  return (
    <>
      <Form
        check={check}
        error={saveError}
        setError={setError}
        onSubmit={handleSave}
        className="mt-4 space-y-5"
      >
        <ChoreFields
          values={values}
          onChange={changeValue}
          categories={categories}
          total={totalWithRooms(values, options, home)}
          pastLogs={pastLogsText(values, chore, pointsField)}
          pointsField={pointsField}
          pointsHelp={pointsHelp(values, chore.hasOptions, pointsField)}
          error={error}
          mustPickPlace={mustPickPlace}
        >
          {chore.hasOptions && (
            <>
              <button type="button" onClick={() => setNamesOpen(true)} className="button-outline">
                {listHasKinds(chore.options) ? 'Change the dishes' : 'Change the names'}
              </button>
              <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
            </>
          )}
        </ChoreFields>
        <div className="sheet-footer">
          <ErrorMessage text={error?.field ? null : error?.text} className="mb-2" />
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Form>
      {(!chore.lastLoggedAt || deletion.error) && (
        <TakeOut
          verb="Delete"
          thing="chore"
          errorText={deletion.error?.text}
          onOpen={() => deletion.setError(null)}
          onTakeOut={handleDelete}
        >
          Delete “{chore.name}” for good? Nobody ever logged it, so no logs go with it.
        </TakeOut>
      )}
      {/* Not in the form: it has forms of its own. */}
      {namesOpen && (
        <ChangeNamesSheet
          chore={chore}
          timeZone={timeZone}
          onListChanged={onListChanged}
          onClose={() => setNamesOpen(false)}
        />
      )}
    </>
  )
}
