// The question of the chore form "Where is it done?": the whole home, a kind of room or one of your
// own rooms, or a category for what has no room, such as Laundry. A home without rooms has only categories.

import { useId } from 'react'
import ErrorMessage from '../messages/ErrorMessage'
import { roomKindName } from '../rooms/kindName'
import { NO_PLACE } from '../rooms/places'
import { asksWhichRoom } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import { choiceKey, whereChoices } from './chorePlaces'

function helpText(values, home, isForMany) {
  if (home.rooms.length === 0) {
    return null
  }
  if (values.roomScope === 'home') {
    const some = home.floors.length > 1 ? 'a floor or some rooms' : 'some rooms'
    const tap = isForMany ? 'One tap on a chore' : 'One tap'
    return `${tap} logs all rooms. For ${some}, tap the three dots in its row.`
  }
  if (asksWhichRoom(values, home)) {
    return `When you log ${isForMany ? 'one' : 'it'}, the app asks which ${roomKindName(values.roomKind)}.`
  }
  return null
}

// categories: null while they are not here. mustPick: the picked room is gone, so nothing is picked.
// problem: the words of an error about the place, or null. isForMany: the answer is for more than one chore.
export default function WhereField({
  values,
  onChange,
  categories,
  mustPick,
  problem,
  isForMany = false,
}) {
  const home = useHome()
  const id = useId()
  const help = mustPick ? null : helpText(values, home, isForMany)
  const describedBy = [help && `${id}-help`, problem && `${id}-error`].filter(Boolean).join(' ')
  const { rooms, others } = whereChoices(values, categories, home)

  function pick(key) {
    const { fields } = [...rooms, ...others].find((choice) => choice.key === key)
    // In a home with no rooms left, a category keeps the place of a chore. Not one that is gone.
    const picked = mustPick ? { ...NO_PLACE, ...fields } : fields
    for (const [field, value] of Object.entries(picked)) {
      onChange(field, value)
    }
  }

  const options = (choices) =>
    choices.map(({ key, choice }) => (
      <option key={key} value={key}>
        {choice}
      </option>
    ))

  return (
    <div className="relative">
      <label htmlFor={id} className="block font-bold">
        {isForMany ? 'Where are they done?' : 'Where is it done?'}
      </label>
      <select
        id={id}
        value={mustPick ? '' : choiceKey(values, home)}
        onChange={(event) => pick(event.target.value)}
        aria-invalid={problem ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        className="field-input mt-1"
      >
        {mustPick && <option value="">Pick a place</option>}
        {rooms.length > 0 ? (
          <>
            <optgroup label="Rooms">{options(rooms)}</optgroup>
            <optgroup label="Not for a room">{options(others)}</optgroup>
          </>
        ) : (
          options(others)
        )}
      </select>
      <ErrorMessage id={`${id}-error`} text={problem} className="mt-1" />
      {help && (
        <p id={`${id}-help`} className="mt-1 text-muted">
          {help}
        </p>
      )}
    </div>
  )
}
