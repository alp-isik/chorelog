// Starts a new household: its name, and tick boxes for the common chores and for a pet.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import { useActionError } from '../api/useActionError'
import { accountProblem } from '../auth/accountChecks'
import CheckboxField from '../components/CheckboxField'
import Form from '../components/Form'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

// onRefused loads the user again: when the answer of the first try got lost, they
// are in the new household already, and the guards open it.
export default function StartForm({ focusFirst, onCreated, onRefused }) {
  const [name, setName] = useState('')
  const [starterChores, setStarterChores] = useState(true)
  const [petChores, setPetChores] = useState(false)
  const [error, setError] = useActionError()
  const [sending, setSending] = useState(false)
  const choresHelpId = useId()
  const petHelpId = useId()
  const trimmedName = name.trim()

  const check = () => (trimmedName ? null : { field: 'name', text: 'Give the household a name.' })

  async function handleSubmit() {
    if (sending) {
      return
    }
    setError(null)
    setSending(true)
    // The phone's time zone decides when a day and a week start. Admins can
    // change it in the settings.
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    try {
      const data = await apiRequest('/group', {
        method: 'POST',
        body: { name: trimmedName, timeZone, starterChores, petChores },
      })
      onCreated({ name: data.group.name, inviteCode: data.group.inviteCode })
    } catch (createError) {
      if (createError.status === 400) {
        await onRefused()
      }
      setError(accountProblem(createError, ['name']))
      setSending(false)
    }
  }

  return (
    <section className="mt-5">
      <h2 className="font-marker text-2xl font-bold">Start a new household</h2>
      <p className="mt-1 text-muted">
        Every chore gives points. More work, more points: you decide together.
      </p>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        <FormField
          label="Household name"
          required
          autoFocus={focusFirst}
          maxLength={50}
          field="name"
          error={error}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div>
          <CheckboxField
            label="Start with common chores"
            checked={starterChores}
            onChange={setStarterChores}
            describedBy={choresHelpId}
          />
          <p id={choresHelpId} className="mt-1 text-muted">
            Dishes, laundry, cleaning and more. You can change them later.
          </p>
        </div>
        <div>
          <CheckboxField
            label="We have a pet"
            checked={petChores}
            onChange={setPetChores}
            describedBy={petHelpId}
          />
          <p id={petHelpId} className="mt-1 text-muted">
            Adds "Feed the pet" and "Walk the dog".
          </p>
        </div>
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Starting…' : 'Start household'}
        </button>
      </Form>
    </section>
  )
}
