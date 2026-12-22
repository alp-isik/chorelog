// One save of a part that shows its own error, next to the button that was
// tapped: { error, setError, saving, save }. error is a text or null.

import { useState } from 'react'
import { useTellIfGone } from '../messages/messages'

export function useSave() {
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const tellIfGone = useTellIfGone()

  // request() runs the API call. failText: what did not work, for a person who
  // went on ("Could not archive Dishes."). Returns true when it worked. A
  // second tap while it runs does nothing.
  async function save(request, failText) {
    if (saving) {
      return false
    }
    setError(null)
    setSaving(true)
    try {
      await request()
      setSaving(false)
      return true
    } catch (saveError) {
      setError(saveError.message)
      setSaving(false)
      tellIfGone(failText, saveError)
      return false
    }
  }

  return { error, setError, saving, save }
}
