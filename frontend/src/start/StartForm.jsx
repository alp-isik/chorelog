// Starts a new household: its name, and a tick box for the common chores, and the pets.

import { useId, useState } from 'react'
import { MAX_NAME } from '../api/limits'
import { apiRequest } from '../api/request'
import { useActionError } from '../api/useActionError'
import { accountProblem } from '../auth/accountChecks'
import CheckboxField from '../components/CheckboxField'
import Form from '../components/Form'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'

const PETS = [
  { pet: 'cat', label: 'Cat' },
  { pet: 'dog', label: 'Dog' },
  { pet: 'other', label: 'Another pet' },
]

// onRefused loads the user again: when the answer of the first try got lost, they
// are in the new household already, and the guards open it.
export default function StartForm({ focusFirst, onCreated, onRefused }) {
  const [name, setName] = useState('')
  const [starterChores, setStarterChores] = useState(true)
  const [pets, setPets] = useState([])
  const [error, setError] = useActionError()
  // Not useSave: after a start, the button stays busy until the new household shows.
  const [sending, setSending] = useState(false)
  const choresHelpId = useId()
  const petHelpId = useId()
  const trimmedName = name.trim()

  const check = () => (trimmedName ? null : { field: 'name', text: 'Give the household a name.' })

  function togglePet(pet) {
    setPets(pets.includes(pet) ? pets.filter((picked) => picked !== pet) : [...pets, pet])
  }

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
      const data = await apiRequest('/household', {
        method: 'POST',
        body: { name: trimmedName, timeZone, starterChores, pets },
      })
      onCreated({ name: data.household.name, inviteCode: data.household.inviteCode })
    } catch (createError) {
      if (createError.status === 400) {
        await onRefused()
      }
      setError(accountProblem(createError, ['name']))
      setSending(false)
    }
  }

  return (
    <section className="mt-group">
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
          maxLength={MAX_NAME}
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
        <fieldset aria-describedby={petHelpId} className="min-w-0">
          <legend className="font-bold">Do you have pets?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {PETS.map(({ pet, label }) => (
              <label key={pet} className="choice max-w-full break-words not-has-checked:bg-paper">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={pets.includes(pet)}
                  onChange={() => togglePet(pet)}
                />
                {label}
              </label>
            ))}
          </div>
          <p id={petHelpId} className="mt-2 text-muted">
            Each adds "Feed the pet". A cat adds "Clean the litter box", a dog "Walk the dog".
          </p>
        </fieldset>
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Starting…' : 'Start household'}
        </button>
      </Form>
    </section>
  )
}
