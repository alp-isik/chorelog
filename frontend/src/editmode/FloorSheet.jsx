// Admin, in edit mode on Chores: the sheet of one floor, with its name, or the one to add a floor with
// its rooms.

import { useId, useState } from 'react'
import { MAX_NAME } from '../api/limits'
import Form from '../components/Form'
import FormField from '../components/FormField'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { MAX_FLOORS, MAX_ROOMS, takenFloorProblem } from '../rooms/roomPlan'
import GoneSheet from './GoneSheet'
import {
  addNewFloor,
  newFloorNames,
  renameFloor,
  roomsForNewFloor,
  roomsOn,
  takeOutFloor,
} from './homeChange'
import TakeOut from './TakeOut'
import { useHomeSave } from './useHomeSave'

// What is wrong with the name of a floor, or null. otherNames: of the other floors.
function nameProblem(field, name, otherNames) {
  const text = name ? takenFloorProblem(name, otherNames) : 'Type the name of the floor.'
  return text && { field, text }
}

// floor: one of home.floors, or null for a new one. home and onSaved: see RoomSheet.
export default function FloorSheet({ floor, ...props }) {
  if (floor) {
    return <EditFloor floor={floor} {...props} />
  }
  return <NewFloor {...props} />
}

function EditFloor({ floor: opened, home: homeNow, onSaved, onClose }) {
  const { home, saveHome, error, setError, saving } = useHomeSave(homeNow)
  // null: not changed.
  const [typed, setTyped] = useState(null)
  const [isTakingOut, setIsTakingOut] = useState(false)
  const floor = home.floors.find(({ id }) => id === opened.id)

  if (!floor) {
    return (
      <GoneSheet title={opened.name} onClose={onClose}>
        Somebody took this floor out. Its logs stay.
      </GoneSheet>
    )
  }

  const name = (typed ?? floor.name).trim()
  const otherNames = home.floors.filter(({ id }) => id !== floor.id).map((other) => other.name)
  const count = roomsOn(home, floor.id).length

  async function handleSave() {
    setIsTakingOut(false)
    if (await saveHome(renameFloor(home, floor, name), `Could not save ${floor.name}.`)) {
      onSaved(`Saved ${name}.`)
    }
  }

  async function handleTakeOut() {
    if (await saveHome(takeOutFloor(home, floor), `Could not take out ${floor.name}.`)) {
      onSaved(`Took out ${floor.name}. Its logs stay.`)
    }
  }

  function handleAsk() {
    setError(null)
    setIsTakingOut(true)
  }

  return (
    <Sheet title={floor.name} onClose={onClose}>
      <Form
        check={() => nameProblem('name', name, otherNames)}
        error={error}
        setError={setError}
        onSubmit={handleSave}
        className="mt-4 space-y-5"
      >
        <FormField
          label="Name of the floor"
          field="name"
          error={error}
          required
          maxLength={MAX_NAME}
          autoComplete="off"
          enterKeyHint="done"
          value={typed ?? floor.name}
          onChange={(event) => setTyped(event.target.value)}
        />
        <ErrorMessage text={error && !error.field && !isTakingOut ? error.text : null} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving && !isTakingOut ? 'Saving…' : 'Save'}
        </button>
      </Form>
      <TakeOut
        thing="floor"
        errorText={isTakingOut ? error?.text : null}
        onOpen={handleAsk}
        onTakeOut={handleTakeOut}
      >
        Take out {floor.name} and its {count === 1 ? 'room' : `${count} rooms`}? All their logs
        stay.
      </TakeOut>
    </Sheet>
  )
}

function NewFloor({ home: homeNow, onSaved, onClose }) {
  const { home, saveHome, error, setError, saving } = useHomeSave(homeNow)
  const [start] = useState(() => newFloorNames(home))
  const [name, setName] = useState(start.name)
  const [first, setFirst] = useState(start.first)
  const [picked, setPicked] = useState([])
  const roomsErrorId = useId()
  const hasFloors = home.floors.length > 1
  // In a home that has floors by now, none of its rooms is here to move.
  const choices = roomsForNewFloor(home)
  const rooms = choices.filter((room) => picked.includes(room.name))
  const newName = name.trim()
  const firstName = first?.trim()

  function toggle(roomName, isOn) {
    setPicked(isOn ? [...picked, roomName] : picked.filter((other) => other !== roomName))
  }

  function roomsProblem() {
    if (rooms.length === 0) {
      return { field: 'rooms', text: 'Tap at least one room.' }
    }
    if (!hasFloors && home.rooms.every(({ id }) => rooms.some((room) => room.id === id))) {
      return {
        field: 'rooms',
        text: `Leave at least one room on ${firstName || 'the other floor'}.`,
      }
    }
    const count = home.rooms.length + rooms.filter((room) => !room.id).length
    return count > MAX_ROOMS
      ? {
          field: 'rooms',
          text: `A home can have up to ${MAX_ROOMS} rooms. This one has ${count}.`,
        }
      : null
  }

  function check() {
    const otherNames = home.floors.map((floor) => floor.name)
    return [
      nameProblem('name', newName, hasFloors ? otherNames : []),
      roomsProblem(),
      hasFloors ? null : nameProblem('first', firstName, [newName]),
    ].filter(Boolean)
  }

  async function handleAdd() {
    const body = addNewFloor(home, { first: firstName, name: newName, rooms })
    if (await saveHome(body, `Could not add ${newName}.`)) {
      onSaved(`Added ${newName}.`)
    }
  }

  if (home.floors.length >= MAX_FLOORS || home.rooms.length === 0) {
    return (
      <Sheet title="Add a floor" onClose={onClose}>
        <p className="mt-4 text-lg">
          {home.rooms.length === 0
            ? 'Add a room first.'
            : `That is the most: ${MAX_FLOORS} floors.`}
        </p>
      </Sheet>
    )
  }

  const problems = error?.problems ?? []
  const roomsText = problems.find((problem) => problem.field === 'rooms')?.text

  return (
    <Sheet title="Add a floor" onClose={onClose}>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleAdd}
        className="mt-4 space-y-5"
      >
        <FormField
          label="Name of the new floor"
          field="name"
          error={error}
          required
          maxLength={MAX_NAME}
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <fieldset className="relative min-w-0">
          <legend className="font-bold">Which rooms are on it?</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {choices.map((room, index) => (
              <label
                key={room.name}
                className="choice max-w-full break-words not-has-checked:bg-paper"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={picked.includes(room.name)}
                  // The first one gets the focus when none is picked.
                  aria-invalid={index === 0 && roomsText ? 'true' : undefined}
                  aria-describedby={index === 0 && roomsText ? roomsErrorId : undefined}
                  onChange={(event) => toggle(room.name, event.target.checked)}
                />
                {room.name}
              </label>
            ))}
          </div>
          <ErrorMessage id={roomsErrorId} text={roomsText} className="mt-2" />
        </fieldset>
        {!hasFloors && (
          <FormField
            label="Name of the floor with your other rooms"
            field="first"
            error={error}
            required
            maxLength={MAX_NAME}
            autoComplete="off"
            value={first ?? ''}
            onChange={(event) => setFirst(event.target.value)}
          />
        )}
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Adding…' : 'Add floor'}
        </button>
      </Form>
    </Sheet>
  )
}
