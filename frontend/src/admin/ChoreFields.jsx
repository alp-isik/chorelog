// The chore fields that the "add" and "edit" pages share: name, category,
// points, priority and "needs a note". The points field is hidden for a
// chore with options: each option has its own points. errorField ('name'
// or 'basePoints') marks the field the form's error (errorId) is about.

import { useId } from 'react'
import FormField from '../components/FormField'
import { MAX_CHORE_NAME, MAX_POINTS } from './choreInput'
import { PRIORITY_MULTIPLIERS } from '../tasks/points'

// "Low x1": the multiplier comes from the points formula, so they stay the same.
const PRIORITIES = [
  { value: 'low', label: `Low x${PRIORITY_MULTIPLIERS.low}` },
  { value: 'medium', label: `Medium x${PRIORITY_MULTIPLIERS.medium}` },
  { value: 'high', label: `High x${PRIORITY_MULTIPLIERS.high}` },
]

export default function ChoreFields({
  values,
  onChange,
  categories,
  hasOptions,
  errorField,
  errorId,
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

      {!hasOptions && (
        <FormField
          label="Points"
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_POINTS}
          step={1}
          required
          errorId={errorField === 'basePoints' ? errorId : undefined}
          value={values.basePoints}
          onChange={(event) => onChange('basePoints', event.target.value)}
        />
      )}

      <fieldset>
        <legend className="font-bold">Priority</legend>
        <p className="text-muted">The points are multiplied by this.</p>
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
          className="size-5 accent-marker"
        />
        Needs a note when logged
      </label>
    </>
  )
}
