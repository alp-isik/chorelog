// A label with its input, and its error under it. error: the error of the form (Form.jsx), or
// null. Its words show here when they are about this field. errorId, in place of it: the id
// of an error line that stands elsewhere, given only while the input is wrong. describedBy:
// the id of a text the input always points to, like a warning. children: what stands under the
// error, like a way on. Every other prop goes to the input. A password gets a button that shows it.

import { useId } from 'react'
import ErrorMessage from '../messages/ErrorMessage'
import PasswordInput from './PasswordInput'

// What is wrong with this field, or null. An error of the API is about one field, a check in the
// browser can find more (problems).
function wordsFor(field, error) {
  if (!field || !error) {
    return null
  }
  const problems = error.problems ?? [error]
  return problems.find((problem) => problem.field === field)?.text ?? null
}

export default function FormField({
  label,
  field,
  error,
  errorId,
  describedBy,
  children,
  ...inputProps
}) {
  const id = useId()
  const ownErrorId = `${id}-error`
  const words = wordsFor(field, error)
  const wrongId = words ? ownErrorId : errorId
  const Input = inputProps.type === 'password' ? PasswordInput : 'input'
  const describedByIds = [describedBy, wrongId].filter(Boolean).join(' ')

  return (
    <div className="relative">
      <label id={`${id}-label`} htmlFor={id} className="block font-bold">
        {label}
      </label>
      <Input
        id={id}
        className="field-input mt-1"
        aria-invalid={wrongId ? 'true' : undefined}
        aria-describedby={describedByIds || undefined}
        {...inputProps}
      />
      {/* The room keeps it off the last button of a sheet when it scrolls into view. */}
      {field && <ErrorMessage id={ownErrorId} text={words} className="mt-1 scroll-mb-4" />}
      {children}
    </div>
  )
}
