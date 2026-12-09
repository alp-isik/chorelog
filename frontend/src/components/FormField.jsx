// A label with its input. errorId, when given, marks the input as wrong and
// points it at the error line with that id. Every other prop goes to the input.

import { useId } from 'react'

export default function FormField({ label, errorId, ...inputProps }) {
  const id = useId()

  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        className="field-input mt-1"
        aria-invalid={errorId ? 'true' : undefined}
        aria-describedby={errorId}
        {...inputProps}
      />
    </div>
  )
}
