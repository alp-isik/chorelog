// The floor of a room, in a home with more than one.

import { useId } from 'react'

// note: what the pick does to the floors, or nothing.
export default function FloorField({ floors, floorId, onPick, note }) {
  const id = useId()
  const noteId = useId()

  if (floors.length < 2) {
    return null
  }
  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        Floor
      </label>
      <select
        id={id}
        value={floorId}
        onChange={(event) => onPick(Number(event.target.value))}
        aria-describedby={noteId}
        className="field-input mt-1"
      >
        {floors.map((floor) => (
          <option key={floor.id} value={floor.id}>
            {floor.name}
          </option>
        ))}
      </select>
      <p id={noteId} role="status" className="mt-1 break-words text-muted empty:absolute">
        {note || ''}
      </p>
    </div>
  )
}
