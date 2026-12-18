// The chore fields that the add and edit forms share: name, category,
// points, priority with the total, and "needs a note". errorField ('name' or
// 'basePoints') marks the field the form's error (errorId) is about.

import { useId } from 'react'
import FormField from '../components/FormField'
import { MAX_CHORE_NAME, MAX_POINTS } from './choreInput'
import { PRIORITY_MULTIPLIERS } from '../tasks/points'

// "Low ×1": the multiplier comes from the points formula, so they stay the same.
const PRIORITIES = [
  { value: 'low', label: `Low ×${PRIORITY_MULTIPLIERS.low}` },
  { value: 'medium', label: `Medium ×${PRIORITY_MULTIPLIERS.medium}` },
  { value: 'high', label: `High ×${PRIORITY_MULTIPLIERS.high}` },
]

// total: what one log gives with the values typed so far (totalText), or
// null. pointsHelp: the line under the points, or null for no points field:
// each one on the list has its own then. children: a field above the points.
export default function ChoreFields({
  values,
  onChange,
  categories,
  total,
  pointsHelp,
  errorField,
  errorId,
  children,
}) {
  const id = useId()

  return (
    <>
      <FormField
        label="Name"
        required
        maxLength={MAX_CHORE_NAME}
        errorId={errorField === 'name' ? errorId : undefined}
        value={values.name}
        onChange={(event) => onChange('name', event.target.value)}
      />

      <div>
        <label htmlFor={`${id}-category`} className="block font-bold">
          Category
        </label>
        <select
          id={`${id}-category`}
          value={values.categoryId}
          onChange={(event) => onChange('categoryId', event.target.value)}
          className="field-input mt-1"
        >
          <option value="">No category</option>
          {categories.map((category) => (
            <option key={category.id} value={String(category.id)}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {children}

      {pointsHelp && (
        <div>
          <FormField
            label="Points"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_POINTS}
            step={1}
            required
            describedBy={`${id}-points-help`}
            errorId={errorField === 'basePoints' ? errorId : undefined}
            value={values.basePoints}
            onChange={(event) => onChange('basePoints', event.target.value)}
          />
          <p id={`${id}-points-help`} className="mt-1 text-muted">
            {pointsHelp}
          </p>
        </div>
      )}

      <fieldset>
        <legend className="font-bold">Priority</legend>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-muted">More important, more points.</p>
          <output className="shrink-0 font-bold">{total}</output>
        </div>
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
      </fieldset>

      <label className="flex items-center gap-3 font-bold">
        <input
          type="checkbox"
          checked={values.requiresComment}
          onChange={(event) => onChange('requiresComment', event.target.checked)}
          className="size-5 shrink-0 accent-marker"
        />
        Needs a note when logged
      </label>
    </>
  )
}

// For a chore with a list to pick from.
export function MembersAddField({ checked, onChange }) {
  return (
    <label className="flex items-center gap-3 font-bold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange('membersAddOptions', event.target.checked)}
        className="size-5 shrink-0 accent-marker"
      />
      Everyone can add to the list, like a new dish
    </label>
  )
}
