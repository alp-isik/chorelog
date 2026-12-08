// A label with its input. Every other prop goes to the input.

import { useId } from 'react'

export default function FormField({ label, ...inputProps }) {
  const id = useId()

  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input id={id} className="field-input mt-1" {...inputProps} />
    </div>
  )
}
