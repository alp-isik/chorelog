// What the form of a new chore and the one to edit a chore do the same: make a picked category that is not
// there yet, send the chore, and ask for another place when another admin took the picked room out.

import { useSave } from '../api/useSave'
import { findOrMakeCategory } from './findOrMakeCategory'

function isRoomGone(values, home) {
  return (
    values.roomScope === 'room' &&
    home.isKnown &&
    !home.rooms.some(({ id }) => id === values.roomId)
  )
}

// values: of the form (choreInput.js). home: from useHome. oldRoomId: the room that the chore has. It
// can keep that one when it is gone.
// Returns:
// - error: why the save failed, with the field "place" when the picked room is gone.
// - saveError, setError, saving: of useSave. saveError is the same error without that field, for the Form.
// - mustPickPlace: the picked room is gone.
// - clearPlaceError(field): call it for each change of a field.
// - saveChore(body, send, failText): makes the picked category first when it is new, then sends the chore.
export function useChoreSave(values, home, oldRoomId = null) {
  const { error: saveError, setError, saving, save } = useSave()
  const mustPickPlace = isRoomGone(values, home) && values.roomId !== oldRoomId
  const isAboutPlace = mustPickPlace && saveError && !saveError.field
  const error = isAboutPlace ? { ...saveError, field: 'place' } : saveError

  // For each changed field: an error about the room that was picked before goes with a new pick.
  function clearPlaceError(field) {
    if (mustPickPlace && field === 'roomScope') {
      setError(null)
    }
  }

  // send(body): sends the chore, and then says that it is saved.
  function saveChore(body, send, failText) {
    save(async () => {
      const categoryId = values.newCategory
        ? await findOrMakeCategory(values.newCategory)
        : body.categoryId
      try {
        await send({ ...body, categoryId })
      } catch (failed) {
        // The picked room can be gone: with the rooms of now, the form asks for another place.
        if (failed.status === 400 && body.roomScope === 'room') {
          home.reload()
        }
        throw failed
      }
    }, failText)
  }

  return { error, saveError, setError, saving, mustPickPlace, clearPlaceError, saveChore }
}
