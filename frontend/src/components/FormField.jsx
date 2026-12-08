// A label with its input. Every other prop goes to the input.

import { useId } from 'react'

export default function FormField({ label, ...inputProps }) {
  const id = useId()

  return (
    <div>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        className="mt-1 w-full rounded-lg border-2 border-ink bg-white px-3 py-2.5 text-base focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
        {...inputProps}
      />
    </div>
  )
}
