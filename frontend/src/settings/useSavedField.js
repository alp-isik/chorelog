// The value of a field in the settings, like useState: [value, setValue]. It starts with the saved
// one, and starts again when that is another one: after a save here, or by someone else.

import { useState } from 'react'

export function useSavedField(saved) {
  const [value, setValue] = useState(saved)
  // The saved one that the field started with.
  const [start, setStart] = useState(saved)
  if (start !== saved) {
    setStart(saved)
    setValue(saved)
  }
  return [value, setValue]
}
