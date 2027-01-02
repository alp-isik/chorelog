// Admin: the form to add a chore, in the sheet on Chores. The name comes first. The last step,
// for the few chores that need it, is a list to pick from when you log, like Paper, Glass and
// Plastic. The API saves the chore and its list at once.
//
// A chore with "dinner" in its name starts with the kinds of dinner, by a tick box that is on.
// It can go off: "Clean up after dinner" does not want them.
//
// Ideas stand under the name (NameIdeas.jsx). They follow "Where is it done?", but only until there is
// a name: a tap on one can fill in another place, and the ideas must stay under the finger.

import { useId, useState } from 'react'
import { postOnce } from '../api/postOnce'
import { useFetch } from '../api/useFetch'
import { pointsFieldOf, totalWithRooms } from '../chores/choreTotal'
import CheckboxField from '../components/CheckboxField'
import Form from '../components/Form'
import { isDinner } from '../logsheet/ideas'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { useHome } from '../rooms/useHome'
import ChoreFields, { MembersAddField } from './ChoreFields'
import {
  POINTS_HELP,
  PICK_PLACE,
  QUICK_JOB_POINTS,
  ROOM_POINTS_HELP,
  checkChore,
  checkOptions,
  choreBody,
  roomsBody,
  emptyChoreValues,
  filledRows,
  newOptionRow,
} from './choreInput'
import { newHeadingOf } from './chorePlaces'
import NameIdeas from './NameIdeas'
import { ideasFor, ideasKey } from './newChoreIdeas'
import NewChoreList from './NewChoreList'
import { sameNameText } from './sameName'
import { useChoreSave } from './useChoreSave'

// The rows of the list to pick from: the ones of an idea, or two empty ones.
function rowsOfIdea(idea) {
  const empty = [newOptionRow(), newOptionRow()]
  return (
    idea?.options?.map(({ label, points }) => ({
      ...newOptionRow(),
      label,
      points: String(points),
    })) ?? empty
  )
}

// What the form starts with: name ('' for none), category ({ id, name } or null), and place: its room, or
// nothing (chorePlaces.js). categories: null while they are not here. chores: the chores that are there.
// onAdded gets the new chore, and its heading when that is another one than where the form started.
export default function NewChoreForm({ categories, category, place, name, chores, onAdded }) {
  const showPoints = useShowsPoints()
  const [startValues] = useState({
    ...emptyChoreValues,
    // With no field for them, a new chore gets the points of a quick job.
    basePoints: showPoints ? '' : QUICK_JOB_POINTS,
    categoryId: category ? String(category.id) : '',
    oldCategory: category,
    name,
    // Edit mode can start with one room of its kind: it stays on offer after another pick.
    offeredRoomId: place?.roomId ?? null,
    ...place,
  })
  const [values, setValues] = useState(startValues)
  // The values of the last moment with no name: the ideas are for its place.
  const [namelessValues, setNamelessValues] = useState(startValues)
  const [pickedName, setPickedName] = useState(null)
  // What the form had before an idea was picked: a second tap brings it back.
  const [beforePick, setBeforePick] = useState(null)
  const archived = useFetch('/chores/archived', { refreshOnReturn: false })
  const [hasOptions, setHasOptions] = useState(false)
  const [wantsKinds, setWantsKinds] = useState(true)
  const [options, setOptions] = useState(() => rowsOfIdea(null))
  const home = useHome()
  const { error, saveError, setError, saving, mustPickPlace, clearPlaceError, saveChore } =
    useChoreSave(values, home)
  const pointsField = pointsFieldOf(values, home)
  const typedPoints = values[pointsField]
  const listHelpId = useId()
  const kindsHelpId = useId()
  const nameNoteId = useId()
  const rows = filledRows(options, typedPoints)
  const mayHaveKinds = !hasOptions && isDinner(values.name)
  const withKinds = mayHaveKinds && wantsKinds

  function changeValue(field, value) {
    clearPlaceError(field)
    if (field === 'name') {
      setPickedName(null)
    }
    // A pick of a place changes a few fields in a row, so each one starts from the newest values.
    const change = (current) => ({ ...current, [field]: value })
    setValues(change)
    if (field === 'name' && value === '') {
      setNamelessValues(change(values))
    } else if (values.name === '') {
      setNamelessValues(change)
    }
  }

  // idea: null for a second tap on the one that is in the form.
  function pickIdea(idea) {
    setError(null)
    setPickedName(idea?.name ?? null)
    if (!idea) {
      setValues(beforePick.values)
      setHasOptions(beforePick.hasOptions)
      setOptions(beforePick.options)
      return
    }
    if (pickedName === null) {
      setBeforePick({ values, hasOptions, options })
    }
    setHasOptions(Boolean(idea.options))
    setOptions(rowsOfIdea(idea))
    setValues({
      ...namelessValues,
      ...idea.place,
      name: idea.name,
      basePoints: String(idea.points),
      priority: idea.priority,
      membersAddOptions: Boolean(idea.membersAddOptions),
    })
  }

  function check() {
    if (mustPickPlace) {
      return PICK_PLACE
    }
    const problem = checkChore(values, pointsField)
    if (problem || !hasOptions) {
      return problem
    }
    return checkOptions(options, { ...values, basePoints: typedPoints })
  }

  function newChoreBody() {
    // The points go along also with a fixed list, where they do not count yet: they do once
    // everyone may add to the list.
    const body = {
      ...choreBody(values, hasOptions, pointsField),
      ...roomsBody(values),
      hasOptions,
      basePoints: Number(typedPoints),
    }
    if (hasOptions) {
      const list = rows.map((row) => ({ label: row.label.trim(), points: Number(row.points) }))
      return { ...body, options: list }
    }
    if (withKinds) {
      return { ...body, hasOptions: true, membersAddOptions: true, withKinds, options: [] }
    }
    return body
  }

  async function sendNew(body) {
    const { chore } = await postOnce('/chores', body)
    onAdded(chore, newHeadingOf(startValues, values, categories ?? [], home))
  }

  function handleSubmit() {
    const body = newChoreBody()
    saveChore(body, sendNew, `Could not add ${body.name}.`)
  }

  const takenNames = [...chores, ...(archived.data?.chores ?? [])].map((chore) => chore.name)
  // A search gave the name already: then there are no ideas.
  const ideas =
    startValues.name === '' ? ideasFor(namelessValues, categories, home, takenNames) : []
  const nameNote = sameNameText(values.name, chores, home)

  return (
    <Form
      check={check}
      error={saveError}
      setError={setError}
      onSubmit={handleSubmit}
      className="mt-4 space-y-5"
    >
      <ChoreFields
        values={values}
        onChange={changeValue}
        categories={categories}
        total={totalWithRooms(values, hasOptions && rows.length > 0 ? rows : null, home)}
        pointsField={pointsField}
        pointsHelp={pointsField === 'roomPoints' ? ROOM_POINTS_HELP : POINTS_HELP}
        error={error}
        mustPickPlace={mustPickPlace}
        nameNoteId={nameNote ? nameNoteId : undefined}
        underName={
          <NameIdeas
            key={ideasKey(namelessValues, categories, home)}
            ideas={ideas}
            isLoading={archived.loading}
            pickedName={pickedName}
            onPick={pickIdea}
            note={nameNote}
            noteId={nameNoteId}
          />
        }
      />

      <div>
        <CheckboxField
          label="Has a list to pick from"
          checked={hasOptions}
          onChange={setHasOptions}
          describedBy={listHelpId}
        />
        <p id={listHelpId} className="mt-1 text-muted">
          For the trash: Paper, Glass, Plastic. You can also add names later.
        </p>
      </div>

      {mayHaveKinds && (
        <div>
          <CheckboxField
            label="Ask what the dinner was"
            checked={wantsKinds}
            onChange={setWantsKinds}
            describedBy={kindsHelpId}
          />
          <p id={kindsHelpId} className="mt-1 text-muted">
            Kinds like Pasta and Soup, with your dishes under them.
          </p>
        </div>
      )}

      {hasOptions && (
        <NewChoreList
          options={options}
          onChange={setOptions}
          basePoints={typedPoints}
          error={error}
          onRowRemoved={() => setError(null)}
        >
          <MembersAddField checked={values.membersAddOptions} onChange={changeValue} />
        </NewChoreList>
      )}

      <div className="sheet-footer">
        <ErrorMessage text={error?.field ? null : error?.text} className="mb-2" />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Adding…' : 'Add chore'}
        </button>
      </div>
    </Form>
  )
}
