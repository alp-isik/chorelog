// Admin, in edit mode on Chores: the sheet of one room, with its picture, its name and its floor, or
// the one to add a room.

import { useState } from 'react'
import { changedFields } from '../api/changedFields'
import { MAX_NAME } from '../api/limits'
import { isSameLabel } from '../chores/optionNames'
import Form from '../components/Form'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { fullRoomName } from '../rooms/placeText'
import { MAX_ROOMS } from '../rooms/roomPlan'
import FloorField from './FloorField'
import GoneSheet from './GoneSheet'
import {
  addRoom,
  changeRoom,
  floorOrNow,
  floorThatGoes,
  roomsOn,
  roomsToAdd,
  takeOutRoom,
} from './homeChange'
import PictureAndName from './PictureAndName'
import TakeOut from './TakeOut'
import { useHomeSave } from './useHomeSave'

// What is wrong with the name of a room on this floor, or null. room: the one that gets the name.
function nameProblem(name, home, floorId, room = null) {
  if (!name) {
    return { field: 'name', text: 'Type the name of the room.' }
  }
  const isTaken = roomsOn(home, floorId).some(
    (other) => other.id !== room?.id && isSameLabel(other.name, name),
  )
  if (!isTaken) {
    return null
  }
  const floor = home.floors.find(({ id }) => id === floorId)
  const text = floor ? `${floor.name} has a room ${name} already.` : `${name} is there already.`
  return { field: 'name', text }
}

// room: one of home.rooms, or null for a new one. floorId: where a new one starts, or null.
// home: from useHome. onSaved(message): it is saved, and the page closes the sheet, says the message
// and loads its data again.
export default function RoomSheet({ room, floorId, ...props }) {
  return room ? <EditRoom room={room} {...props} /> : <NewRoom floorId={floorId} {...props} />
}

function EditRoom({ room: opened, home: homeNow, onSaved, onClose }) {
  const { home, saveHome, error, setError, saving } = useHomeSave(homeNow)
  // Only what the person changed: { name, picture, floorId }.
  const [changes, setChanges] = useState({})
  const [isTakingOut, setIsTakingOut] = useState(false)
  const room = home.rooms.find(({ id }) => id === opened.id)

  if (!room) {
    return (
      <GoneSheet title={opened.name} onClose={onClose}>
        Somebody took this room out. Its logs stay.
      </GoneSheet>
    )
  }

  const values = { name: room.name, picture: room.picture ?? null, floorId: room.floorId }
  const { name, picture } = { ...values, ...changes }
  const floorId = floorOrNow(home.floors, changes.floorId, room.floorId)
  const typedName = name.trim()
  const goes = floorThatGoes(home, room)

  function change(field, value) {
    setChanges((current) => ({ ...current, [field]: value }))
  }

  async function handleSave() {
    setIsTakingOut(false)
    const changed = changedFields(values, { name: typedName, picture, floorId })
    if (await saveHome(changeRoom(home, room, changed), `Could not save ${room.name}.`)) {
      onSaved(`Saved ${typedName}.`)
    }
  }

  async function handleTakeOut() {
    if (await saveHome(takeOutRoom(home, room), `Could not take out ${room.name}.`)) {
      onSaved(`Took out ${room.name}. Its logs stay.`)
    }
  }

  function handleAsk() {
    setError(null)
    setIsTakingOut(true)
  }

  return (
    <Sheet title={fullRoomName(room, home)} onClose={onClose}>
      <Form
        check={() => nameProblem(typedName, home, floorId, room)}
        error={error}
        setError={setError}
        onSubmit={handleSave}
        className="mt-4 space-y-5"
      >
        <PictureAndName
          label="Name"
          name={name}
          onName={(value) => change('name', value)}
          picture={picture}
          onPicture={(value) => change('picture', value)}
          errorText={error?.field ? error.text : null}
          isNameWrong={Boolean(error?.field)}
          required
          maxLength={MAX_NAME}
          autoComplete="off"
          enterKeyHint="done"
        />
        <FloorField
          floors={home.floors}
          floorId={floorId}
          onPick={(value) => change('floorId', value)}
          note={goes && floorId !== room.floorId && `${goes.name} has no other room, so it goes.`}
        />
        <ErrorMessage text={error && !error.field && !isTakingOut ? error.text : null} />
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving && !isTakingOut ? 'Saving…' : 'Save'}
        </button>
      </Form>
      <TakeOut
        thing="room"
        errorText={isTakingOut ? error?.text : null}
        onOpen={handleAsk}
        onTakeOut={handleTakeOut}
      >
        Take out {room.name}? All its logs stay.
        {goes && ` ${goes.name} has no other room, so it goes too.`}
      </TakeOut>
    </Sheet>
  )
}

function NewRoom({ floorId, home: homeNow, onSaved, onClose }) {
  const { home, saveHome, error, setError, saving } = useHomeSave(homeNow)
  const [pickedFloorId, setPickedFloorId] = useState(floorId)
  const [name, setName] = useState('')
  const [picture, setPicture] = useState(null)
  // The last save was a tap on a room of the app.
  const [isTapped, setIsTapped] = useState(false)
  const typedName = name.trim()
  // The floor can be gone by now.
  const floor = home.floors.find(({ id }) => id === pickedFloorId) ?? home.floors[0]
  const newFloorId = floor?.id ?? null
  const ownError = isTapped ? null : error

  async function add(room) {
    if (await saveHome(addRoom(home, newFloorId, room), `Could not add ${room.name}.`)) {
      onSaved(`Added ${room.name}.`)
    }
  }

  function handleTap({ name: tappedName, kind }) {
    setIsTapped(true)
    add({ name: tappedName, kind })
  }

  function handleAdd() {
    setIsTapped(false)
    return add({ name: typedName, picture })
  }

  // The wrong fields are of the form, not of the last tap.
  function setOwnError(problem) {
    setIsTapped(false)
    setError(problem)
  }

  if (home.rooms.length >= MAX_ROOMS) {
    return (
      <Sheet title="Add a room" onClose={onClose}>
        <p className="mt-4 text-lg">That is the most: {MAX_ROOMS} rooms.</p>
      </Sheet>
    )
  }

  return (
    <Sheet title="Add a room" onClose={onClose}>
      <div className="mt-4 space-y-5">
        <FloorField floors={home.floors} floorId={newFloorId} onPick={setPickedFloorId} />
        <div>
          <ul aria-label="Rooms to add" className="flex flex-wrap gap-2">
            {roomsToAdd(home, newFloorId).map((room) => (
              <li key={room.kind} className="max-w-full">
                <button
                  type="button"
                  onClick={() => handleTap(room)}
                  aria-disabled={saving}
                  className="room-new aria-disabled:opacity-60"
                >
                  {room.label}
                </button>
              </li>
            ))}
          </ul>
          <ErrorMessage text={isTapped ? error?.text : null} className="mt-2" />
        </div>
        <Form
          check={() => nameProblem(typedName, home, newFloorId)}
          error={ownError}
          setError={setOwnError}
          onSubmit={handleAdd}
          className="space-y-5"
        >
          <PictureAndName
            label="Or a name of your own"
            name={name}
            onName={setName}
            picture={picture}
            onPicture={setPicture}
            errorText={ownError?.text}
            isNameWrong={Boolean(ownError?.field)}
            maxLength={MAX_NAME}
            autoComplete="off"
            enterKeyHint="done"
          />
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving && !isTapped ? 'Adding…' : 'Add room'}
          </button>
        </Form>
      </div>
    </Sheet>
  )
}
