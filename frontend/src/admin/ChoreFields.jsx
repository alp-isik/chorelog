// The chore fields that the add and edit forms share: name, where it is done, points, priority with
// the total, and "needs a note". error: the error of the form. One about 'name',
// 'place' or the points shows at its field.

import { useId } from 'react'
import { MAX_CHORE_NAME } from '../api/limits'
import { PRIORITY_MULTIPLIERS } from '../chores/chorePoints'
import CheckboxField from '../components/CheckboxField'
import FormField from '../components/FormField'
import { useShowsPoints } from '../points/pointsShown'
import WhereField from './WhereField'

// "Low ×1": the multiplier comes from the points formula, so they stay the same.
const PRIORITIES = [
  { value: 'low', label: `Low ×${PRIORITY_MULTIPLIERS.low}` },
  { value: 'medium', label: `Medium ×${PRIORITY_MULTIPLIERS.medium}` },
  { value: 'high', label: `High ×${PRIORITY_MULTIPLIERS.high}` },
]

// categories: null while they are not here. pointsField: the value that the points field changes
// (choreInput.js). total: what one log gives with the values typed so far (chores/choreTotal.js). pastLogs: what
// a save does to the logs that are there, or nothing for a new chore. pointsHelp: the line under the
// points, or null for no points field: each one on the list has its own then. mustPickPlace: the
// picked room is gone. underName: what stands under the name of a new chore, or nothing
// (NameIdeas.jsx). nameNoteId: the id of a text in it that is about the typed name. children: a field
// above the points. A household that hides the points has no fields for them here: the values stay as
// the form got them.
export default function ChoreFields({
  values,
  onChange,
  categories,
  total,
  pastLogs,
  pointsField,
  pointsHelp,
  error,
  mustPickPlace,
  underName,
  nameNoteId,
  children,
}) {
  const id = useId()
  const showPoints = useShowsPoints()

  return (
    <>
      <FormField
        label="Name"
        required
        maxLength={MAX_CHORE_NAME}
        field="name"
        error={error}
        describedBy={nameNoteId}
        value={values.name}
        onChange={(event) => onChange('name', event.target.value)}
      >
        {underName}
      </FormField>

      <WhereField
        values={values}
        onChange={onChange}
        categories={categories}
        mustPick={mustPickPlace}
        problem={error?.field === 'place' ? error.text : null}
      />

      {children}

      {showPoints && pointsHelp && (
        <div>
          <FormField
            label={pointsField === 'roomPoints' ? 'Points for one room' : 'Points'}
            // Not a number field: there, "1,5" turns into 15 without a word.
            inputMode="numeric"
            required
            describedBy={`${id}-points-help`}
            field={pointsField}
            error={error}
            value={values[pointsField]}
            onChange={(event) => onChange(pointsField, event.target.value)}
          />
          <p id={`${id}-points-help`} className="mt-1 text-muted">
            {pointsHelp}
          </p>
        </div>
      )}

      {showPoints && (
        <fieldset>
          <legend className="font-bold">Priority</legend>
          <p className="text-muted">More important, more points.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRIORITIES.map((priority) => (
              <label key={priority.value} className="choice">
                <input
                  type="radio"
                  name={`${id}-priority`}
                  className="sr-only"
                  checked={values.priority === priority.value}
                  onChange={() => onChange('priority', priority.value)}
                />
                {priority.label}
              </label>
            ))}
          </div>
          <output className="mt-3 block font-bold">{total}</output>
          {pastLogs && <p className="mt-1">{pastLogs}</p>}
        </fieldset>
      )}

      <CheckboxField
        label="Needs a note when logged"
        checked={values.requiresComment}
        onChange={(checked) => onChange('requiresComment', checked)}
      />
    </>
  )
}

// For a chore with a list to pick from.
export function MembersAddField({ checked, onChange }) {
  return (
    <CheckboxField
      label="Everyone can add to the list, like a new dish"
      checked={checked}
      onChange={(value) => onChange('membersAddOptions', value)}
    />
  )
}
