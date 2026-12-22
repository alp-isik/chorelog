// The household's name and its time zone, in the settings: admins change them, each with
// its own "Save" that shows after a change. A member reads them.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { adminNames, isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import ErrorMessage from '../messages/ErrorMessage'
import NameForm from './NameForm'

const MAX_NAME = 50

// "America/New_York" reads as "America/New York".
function zoneLabel(zone) {
  return zone.replaceAll('_', ' ')
}

// Every time zone the browser knows. "UTC", the API's default, is not in
// that list, so the current zone is added when it is missing.
function zoneOptions(current) {
  const zones = Intl.supportedValuesOf('timeZone')
  if (zones.includes(current)) {
    return zones
  }
  return [current, ...zones]
}

// members: everyone in the household, or undefined when they did not load. onSaved gets
// what was saved, in words, and moves the focus on.
export default function HouseholdForms({ members, onSaved }) {
  const { user, refreshUser } = useAuth()
  const { group } = user

  // Only the field that changed, so two admins can change one each.
  async function save(changes, message) {
    await apiRequest('/group', { method: 'PATCH', body: changes })
    onSaved(message)
    await refreshUser()
  }

  if (!isAdmin(user)) {
    return (
      <section className="card mt-3 break-words">
        <p className="font-marker text-xl font-bold">{group.name}</p>
        <p className="mt-1">The week resets on Monday at midnight, {zoneLabel(group.timeZone)}.</p>
        <p className="mt-1 text-muted">To change it, ask {adminNames(members)}.</p>
      </section>
    )
  }

  return (
    <section className="card mt-3 space-y-4">
      <NameForm
        key={group.name}
        label="Household name"
        name={group.name}
        maxLength={MAX_NAME}
        emptyText="Give the household a name."
        onSave={(name) => save({ name }, `Saved ${name}.`)}
      />
      <TimeZoneForm
        key={group.timeZone}
        savedZone={group.timeZone}
        onSave={(timeZone) => save({ timeZone }, `Saved ${zoneLabel(timeZone)}.`)}
      />
    </section>
  )
}

function TimeZoneForm({ savedZone, onSave }) {
  const [timeZone, setTimeZone] = useState(savedZone)
  const { error, saving, save } = useSave()
  const id = useId()
  const helpId = useId()

  function handleSubmit() {
    save(() => onSave(timeZone), 'Could not save the time zone.')
  }

  return (
    <Form onSubmit={handleSubmit}>
      <label htmlFor={id} className="block font-bold">
        Time zone
      </label>
      <p id={helpId} className="text-muted">
        The week resets on Monday at midnight in this zone.
      </p>
      <div className="mt-1 flex items-end gap-2">
        <select
          id={id}
          aria-describedby={helpId}
          value={timeZone}
          onChange={(event) => setTimeZone(event.target.value)}
          className="field-input min-w-0 flex-1"
        >
          {zoneOptions(savedZone).map((zone) => (
            <option key={zone} value={zone}>
              {zoneLabel(zone)}
            </option>
          ))}
        </select>
        {timeZone !== savedZone && (
          <button type="submit" aria-disabled={saving} className="button-outline h-12">
            Save
          </button>
        )}
      </div>
      <ErrorMessage text={error?.text} className="mt-2" />
    </Form>
  )
}
