// A label with its input, and its error under it. error: the error of the form, { text,
// field } or null. It shows here when it is about this field. errorId, in place of it: the id
// of an error line that stands elsewhere, given only while the input is wrong. describedBy:
// the id of a text the input always points to, like a warning. Every other prop goes to the
// input.

import { useId } from 'react'
import ErrorMessage from '../messages/ErrorMessage'

export default function FormField({ label, field, error, errorId, describedBy, ...inputProps }) {
  const id = useId()
  const ownErrorId = `${id}-error`
  const isWrong = Boolean(error?.field) && error.field === field
  const wrongId = isWrong ? ownErrorId : errorId
  const describedByIds = [describedBy, wrongId].filter(Boolean).join(' ')

  return (
    <div className="relative">
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        className="field-input mt-1"
        aria-invalid={wrongId ? 'true' : undefined}
        aria-describedby={describedByIds || undefined}
        {...inputProps}
      />
      {field && (
        <ErrorMessage id={ownErrorId} text={isWrong ? error.text : null} className="mt-1" />
      )}
    </div>
  )
}
