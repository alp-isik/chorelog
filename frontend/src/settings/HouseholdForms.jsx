// The household's name and its time zone, in the settings of an admin, each with its own "Save"
// that shows after a change, and the switch for the points, which saves at once.

import { useId, useState } from 'react'
import { MAX_NAME } from '../api/limits'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import { useOnLeave } from '../browser/useOnLeave'
import CheckboxField from '../components/CheckboxField'
import Form from '../components/Form'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'
import { showsPoints } from '../points/pointsShown'
import NameForm from './NameForm'
import { useSavedField } from './useSavedField'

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

// onSaved gets what was saved, in words, and moves the focus on.
export default function HouseholdForms({ onSaved }) {
  const { user, refreshUser } = useAuth()
  const { household } = user

  // Only the field that changed, so two admins can change one each.
  async function saveHousehold(changes, message) {
    await apiRequest('/household', { method: 'PATCH', body: changes })
    onSaved(message)
    await refreshUser()
  }

  return (
    <div className="mt-part space-y-4">
      <NameForm
        label="Household name"
        name={household.name}
        maxLength={MAX_NAME}
        emptyText="Give the household a name."
        onSave={(name) => saveHousehold({ name }, 'Saved the household name.')}
      />
      <TimeZoneForm
        savedZone={household.timeZone}
        onSave={(timeZone) => saveHousehold({ timeZone }, 'Saved the time zone.')}
      />
      <PointsSwitch user={user} refreshUser={refreshUser} />
    </div>
  )
}

function TimeZoneForm({ savedZone, onSave }) {
  const [timeZone, setTimeZone] = useSavedField(savedZone)
  const { error, saving, save } = useSave()
  const id = useId()
  const helpId = useId()

  function handleSubmit() {
    return save(() => onSave(timeZone), 'Could not save the time zone.')
  }

  useOnLeave(() => {
    if (timeZone !== savedZone && !saving) {
      handleSubmit()
    }
  })

  return (
    <Form onSubmit={handleSubmit}>
      <label htmlFor={id} className="block font-bold">
        Time zone
      </label>
      <p id={helpId} className="text-muted">
        A new day starts at midnight here, for everyone at home.
      </p>
      <div className="mt-1 flex flex-wrap items-end gap-2">
        <select
          id={id}
          aria-describedby={helpId}
          value={timeZone}
          onChange={(event) => setTimeZone(event.target.value)}
          className="field-input w-auto min-w-0 flex-1 basis-40"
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

// The focus stays on it: nothing goes away after the save.
function PointsSwitch({ user, refreshUser }) {
  const { showBriefly } = useMessages()
  const { error, saving, save } = useSave()
  // What was picked, until the household has it.
  const [picked, setPicked] = useState(null)
  const helpId = useId()

  async function change(isOn) {
    if (saving) {
      return
    }
    setPicked(isOn)
    const saved = await save(
      () => apiRequest('/household', { method: 'PATCH', body: { pointsHidden: !isOn } }),
      'Could not change the points.',
    )
    if (saved) {
      showBriefly(isOn ? 'Points are on.' : 'Points are off.')
    }
    // Also after an error: the change may be saved.
    await refreshUser()
    setPicked(null)
  }

  return (
    <div>
      <CheckboxField
        label="Points"
        checked={picked ?? showsPoints(user)}
        onChange={change}
        describedBy={helpId}
      />
      <p id={helpId} className="mt-1 text-muted">
        Off: chores show who did them and when, with no points and no winner. Turn it on, and all
        points are back.
      </p>
      <ErrorMessage text={error?.text} className="mt-2" />
    </div>
  )
}
