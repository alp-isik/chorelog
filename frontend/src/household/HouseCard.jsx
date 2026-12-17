// The top of the Household page: the cottage, the household's name as the
// page's h1, and the time zone the points week starts in. Admins get a
// pencil button that opens one form for the name and the time zone.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import Cottage from '../art/Cottage'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { PencilIcon } from '../components/icons'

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

// group: { name, timeZone }. heading: the page's h1 ref from usePageTitle.
export default function HouseCard({ group, heading, canEdit, onSaved }) {
  const [editing, setEditing] = useState(false)
  const editButton = useRef(null)

  // The form goes away: the focus goes back to the button that opened it.
  function closeForm() {
    flushSync(() => setEditing(false))
    editButton.current.focus()
  }

  async function handleSaved(changes) {
    closeForm()
    await onSaved(changes)
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-3">
        <Cottage />
        <div className="min-w-0 flex-1">
          {/* The same size as the household name above "Chores": the h1 for screen readers, a label to the eye. */}
          <h1 ref={heading} tabIndex={-1} className="font-marker text-lg font-bold break-words">
            {group.name}
          </h1>
          {/* The pencil sits on the time zone line, so the name gets the full width. */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-sm text-muted">
              Week resets Monday, {cityLabel(group.timeZone)} time
            </p>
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
        </div>
      </div>
      {editing && <EditForm group={group} onCancel={closeForm} onSaved={handleSaved} />}
    </div>
  )
}

function EditForm({ group, onCancel, onSaved }) {
  const [name, setName] = useState(group.name)
  const [timeZone, setTimeZone] = useState(group.timeZone)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()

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
      await apiRequest('/group', { method: 'PATCH', body: { name: trimmedName, timeZone } })
      await onSaved({ changedMe: true, changedList: timeZone !== group.timeZone })
    } catch (saveError) {
      setError({ text: saveError.message })
      setSending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 space-y-4 rounded-lg border-2 border-ink bg-paper p-4"
    >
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
      <div className="flex gap-2">
        <button type="submit" aria-disabled={sending} className="button-primary flex-1">
          {sending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="button-outline px-4">
          Cancel
        </button>
      </div>
    </form>
  )
}
