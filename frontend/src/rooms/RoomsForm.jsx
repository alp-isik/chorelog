// "Which rooms do you have?": the rooms of a home to tap, on one floor or on several. For a new
// household (StartPage), and for one that is there (SavedRooms). It sends the whole set at once, so a
// second try after a lost answer gives the same rooms.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useOnLeave } from '../browser/useOnLeave'
import CheckboxField from '../components/CheckboxField'
import ConfirmStep from '../components/ConfirmStep'
import Form from '../components/Form'
import { PlusIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'
import StatusMessage from '../messages/StatusMessage'
import FloorCard from './FloorCard'
import RoomButtons from './RoomButtons'
import {
  addFloor,
  doubleNames,
  floorNameProblem,
  joinFloors,
  listOf,
  MAX_FLOORS,
  pickedRooms,
  removeFloor,
  roomsProblem,
  roomsToSave,
  savedFloors,
  splitIntoFloors,
  takenOutNames,
  usualFloors,
} from './roomPlan'

// How the two messages start that a save makes untrue.
const NOT_SAVED = 'Your rooms are not saved.'
const SAVE_FAILED = 'Could not save the rooms.'

function takenOutText(names, savesOnLeave) {
  if (names.length === 0) {
    return null
  }
  const when = savesOnLeave ? 'when you save or leave this page' : 'when you save'
  if (names.length === 1) {
    return `${names[0]} goes ${when}. All its logs stay.`
  }
  const what = names.length > 3 ? `${names.length} rooms` : listOf(names)
  return `${what} go ${when}. All their logs stay.`
}

// saved: the answer of GET /rooms, or null for a new household. onSaved gets the saved ones.
// onOutdated(text): another admin changed the rooms meanwhile, so this set can't be saved. children:
// what stands under "Save rooms". savesOnLeave: a change is also saved when the person goes to
// another page, like a field in the settings. Not next to a button that saves nothing (SkipRooms).
export default function RoomsForm({
  saved = null,
  savesOnLeave = saved !== null,
  onSaved,
  onOutdated,
  children,
}) {
  const [floors, setFloors] = useState(() => (saved ? savedFloors(saved) : usualFloors()))
  const [firstBody] = useState(() => JSON.stringify(roomsToSave(floors, saved)))
  const [asksToJoin, setAsksToJoin] = useState(false)
  const [newFloorKey, setNewFloorKey] = useState(null)
  const { error, setError, saving, save } = useSave()
  const { showProblem, dropProblem } = useMessages()
  const floorsBox = useRef(null)
  // The page can go away a moment after the save or a 409, and must not save again then.
  const isOver = useRef(false)
  const hasFloors = floors.length > 1
  const body = roomsToSave(floors, saved)
  const problem =
    floors.map((floor) => floorNameProblem(floor, floors)).find(Boolean) ??
    roomsProblem(body, saved)

  // What is on its way must not change on the screen.
  function change(newFloors) {
    if (!saving) {
      setFloors(newFloors)
    }
  }

  function changeFloor(changed) {
    change(floors.map((floor) => (floor.key === changed.key ? changed : floor)))
  }

  function handleFloorsTick(isOn) {
    if (isOn) {
      setAsksToJoin(false)
      change(splitIntoFloors(floors))
      return
    }
    // With rooms on one floor only, nothing gets lost.
    if (floors.filter((floor) => pickedRooms(floor).length > 0).length > 1) {
      setAsksToJoin(true)
    } else {
      change(joinFloors(floors))
    }
  }

  // What had the focus goes away: it goes to the tick box.
  function closeAndFocusTick(update) {
    flushSync(update)
    floorsBox.current.focus()
  }

  function handleAddFloor() {
    const more = addFloor(floors)
    setNewFloorKey(more.at(-1).key)
    change(more)
  }

  function handleSubmit() {
    return save(async () => {
      let savedRooms
      try {
        // before: the API refuses to undo what another admin changed since then.
        savedRooms = await apiRequest('/rooms', {
          method: 'PUT',
          body: { ...body, before: saved ?? undefined },
        })
      } catch (failed) {
        // Only for rooms that were saved before: those of a new household have no ids.
        if (failed.status === 409) {
          isOver.current = true
          onOutdated(failed.message)
        }
        throw failed
      }
      isOver.current = true
      dropProblem(NOT_SAVED)
      dropProblem(SAVE_FAILED)
      onSaved(savedRooms)
    }, SAVE_FAILED)
  }

  useOnLeave(() => {
    if (!savesOnLeave || saving || isOver.current || JSON.stringify(body) === firstBody) {
      return
    }
    if (problem) {
      showProblem(`${NOT_SAVED} ${problem}`)
    } else {
      handleSubmit()
    }
  })

  const doubles = doubleNames(floors)

  return (
    <>
      <div className="mt-group">
        <CheckboxField
          ref={floorsBox}
          label="More than one floor"
          checked={hasFloors}
          onChange={handleFloorsTick}
        />
      </div>
      {asksToJoin && hasFloors && (
        <ConfirmStep
          confirmLabel="Put together"
          onConfirm={() =>
            closeAndFocusTick(() => {
              setAsksToJoin(false)
              change(joinFloors(floors))
            })
          }
          onCancel={() => closeAndFocusTick(() => setAsksToJoin(false))}
        >
          Put the rooms of all floors together?
          {doubles.length > 0 &&
            ` The same name on two floors becomes one room: ${listOf(doubles)}.`}
        </ConfirmStep>
      )}

      {!hasFloors && (
        <RoomButtons
          key={floors[0].key}
          floor={floors[0]}
          legend="Your rooms"
          onChange={changeFloor}
          className="mt-group"
        />
      )}
      {hasFloors && (
        <div className="mt-group space-y-3">
          {floors.map((floor) => (
            <FloorCard
              key={floor.key}
              floor={floor}
              floors={floors}
              isNew={floor.key === newFloorKey}
              onChange={changeFloor}
              onRemove={() => closeAndFocusTick(() => change(removeFloor(floors, floor)))}
            />
          ))}
          {floors.length < MAX_FLOORS ? (
            <button type="button" onClick={handleAddFloor} className="button-text">
              <PlusIcon />
              Add a floor
            </button>
          ) : (
            <p className="flex min-h-11 items-center text-muted">
              That is the most: {MAX_FLOORS} floors.
            </p>
          )}
        </div>
      )}

      <Form
        check={() => problem && { text: problem }}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-section"
      >
        <StatusMessage
          text={takenOutText(takenOutNames(body, saved), savesOnLeave)}
          className="mb-3 break-words"
        />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Saving…' : 'Save rooms'}
        </button>
        <ErrorMessage text={error?.text} className="mt-3" />
      </Form>
      {children}
    </>
  )
}
