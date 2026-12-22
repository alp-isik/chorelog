// The top of the Household page: the household's name as the page's h1, and the
// time zone the points week starts in. Admins get a pencil button that opens
// one form for the name and the time zone.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { changedFields } from '../api/changedFields'
import { apiRequest } from '../api/request'
import FormField from '../components/FormField'
import { PencilIcon } from '../components/icons'
import PageHeading from '../layout/PageHeading'
import ErrorMessage from '../messages/ErrorMessage'
import { useTellIfGone } from '../messages/messages'

const MAX_NAME = 50

// "America/New_York" reads as "America/New York".
function zoneLabel(zone) {
  return zone.replaceAll('_', ' ')
}

// "America/New_York" reads as "New York": short, so the line fits a phone.
function cityLabel(zone) {
  return zoneLabel(zone.split('/').at(-1))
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

// group: { name, timeZone }. heading and back: see PageHeading. onSaved gets the
// message to show.
export default function HouseholdHeading({ group, heading, back, canEdit, onSaved }) {
  const [editing, setEditing] = useState(false)
  const editButton = useRef(null)

  // The form goes away: the focus goes back to the button that opened it.
  function closeForm() {
    flushSync(() => setEditing(false))
    editButton.current?.focus()
  }

  async function handleSaved(message) {
    closeForm()
    await onSaved(message)
  }

  return (
    <>
      <PageHeading heading={heading} back={back}>
        {group.name}
      </PageHeading>
      <div className="mt-1 flex min-h-10 items-center justify-between gap-3">
        <p className="min-w-0 text-muted">Week resets Monday, {cityLabel(group.timeZone)} time</p>
        {canEdit && !editing && (
          <button
            ref={editButton}
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit household"
            title="Edit household"
            className="button-icon"
          >
            <PencilIcon />
          </button>
        )}
      </div>
      {editing && <EditForm group={group} onCancel={closeForm} onSaved={handleSaved} />}
    </>
  )
}

function EditForm({ group, onCancel, onSaved }) {
  // What the API had when the form opened.
  const [before] = useState({ name: group.name, timeZone: group.timeZone })
  const [name, setName] = useState(group.name)
  const [timeZone, setTimeZone] = useState(group.timeZone)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const tellIfGone = useTellIfGone()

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
    try {
      const changes = changedFields(before, { name: trimmedName, timeZone })
      await apiRequest('/group', { method: 'PATCH', body: changes })
      await onSaved(`Saved ${trimmedName}.`)
    } catch (saveError) {
      setError({ text: saveError.message })
      tellIfGone(`Could not save ${trimmedName}.`, saveError)
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card mt-4 space-y-4">
      <FormField
        label="Household name"
        required
        maxLength={MAX_NAME}
        // The form opens after a tap on the pencil, which goes away.
        autoFocus
        errorId={error?.field === 'name' ? errorId : undefined}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <label className="block">
        <span className="block font-bold">Time zone</span>
        <span className="block text-muted">The week resets Monday at midnight in this zone.</span>
        <select
          value={timeZone}
          onChange={(event) => setTimeZone(event.target.value)}
          className="field-input mt-1"
        >
          {zoneOptions(group.timeZone).map((zone) => (
            <option key={zone} value={zone}>
              {zoneLabel(zone)}
            </option>
          ))}
        </select>
      </label>
      <ErrorMessage id={errorId} text={error?.text} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" aria-disabled={sending} className="button-primary w-auto grow">
          {sending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="button-outline px-4">
          Cancel
        </button>
      </div>
    </form>
  )
}
