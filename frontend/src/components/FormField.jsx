// A label with its input. errorId, when given, marks the input as wrong and
// points it at the error line with that id. describedBy, when given, is the id
// of a text the input always points to, like a warning. Every other prop goes
// to the input.

import { useId } from 'react'

export default function FormField({ label, errorId, describedBy, ...inputProps }) {
  const id = useId()
  const describedByIds = [describedBy, errorId].filter(Boolean).join(' ')

  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        className="field-input mt-1"
        aria-invalid={errorId ? 'true' : undefined}
        aria-describedby={describedByIds || undefined}
        {...inputProps}
      />
    </div>
  )
}
