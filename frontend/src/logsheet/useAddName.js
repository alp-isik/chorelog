// Adds a name to the list of a chore, for the log sheet: { adding, addError, setAddError, add }.

import { useState } from 'react'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { useTellIfGone } from '../messages/messages'

// onListChanged loads the chores again.
export function useAddName(chore, onListChanged) {
  const [addError, setAddError] = useActionError()
  const [adding, setAdding] = useState(false)
  const tellIfGone = useTellIfGone()

  // place: { parentId }, or {} when the API picks the kind by the words. Returns the new name as
  // the API has it, or null after an error.
  async function add(label, place) {
    setAddError(null)
    setAdding(true)
    let added = null
    try {
      const data = await apiRequest(`/chores/${chore.id}/options`, {
        method: 'POST',
        body: { label: label.trim(), ...place },
      })
      added = data.option
    } catch (failed) {
      setAddError(actionError(failed))
      tellIfGone(`Could not add ${label.trim()}.`, failed)
    }
    setAdding(false)
    // Also after an error: the name may be saved, and only the answer got lost.
    onListChanged()
    return added
  }

  return { adding, addError, setAddError, add }
}
