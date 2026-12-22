// Starts a new household: its name, and a tick box for the common chores.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

// onRefused loads the user again: when the answer of the first try got lost, they
// are in the new household already, and the guards open it.
export default function StartForm({ focusFirst, onCreated, onRefused }) {
  const [name, setName] = useState('')
  const [starterChores, setStarterChores] = useState(true)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const choresHelpId = useId()

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError({ field: 'name', text: 'Give the household a name.' })
      return
    }

    setError(null)
    setSending(true)
    // The phone's time zone decides when a day and a week start. Admins can
    // change it on the Household page.
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    try {
      const data = await apiRequest('/group', {
        method: 'POST',
        body: { name: trimmedName, timeZone, starterChores },
      })
      onCreated({ name: data.group.name, inviteCode: data.group.inviteCode })
    } catch (createError) {
      if (createError.status === 400) {
        await onRefused()
      }
      setError({ text: createError.message })
      setSending(false)
    }
  }

  return (
    <section className="mt-5">
      <h2 className="font-marker text-2xl font-bold">Start a new household</h2>
      <p className="mt-1 text-muted">
        Every chore gives points. More work, more points: you decide together.
      </p>
      <form onSubmit={handleSubmit} className="mt-3 space-y-4">
        <FormField
          label="Household name"
          required
          autoFocus={focusFirst}
          maxLength={50}
          errorId={error?.field === 'name' ? errorId : undefined}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div>
          <label className="flex items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={starterChores}
              onChange={(event) => setStarterChores(event.target.checked)}
              aria-describedby={choresHelpId}
              className="size-5 shrink-0 accent-marker"
            />
            Start with common chores
          </label>
          <p id={choresHelpId} className="mt-1 text-muted">
            Dishes, laundry, cleaning and more. You can change them later.
          </p>
        </div>
        <ErrorMessage id={errorId} text={error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Starting…' : 'Start household'}
        </button>
      </form>
    </section>
  )
}
