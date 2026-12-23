// A form that checks its own fields: without noValidate, the browser would stop it with a
// bubble in its own words and language.
//
// check() returns the first wrong field, { field, text }, or null. It runs before onSubmit, and
// sets it as the error of the form. error and setError: from useSave or useActionError. The
// words at a field go when it is right again, not with the next send: until then, they would
// say something that is not true.
//
// onSubmit takes no event. It returns the promise of the send, so a field that the API refuses
// gets the focus too, like one that the check finds.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusWrongField } from './focusWrongField'

// What the check found, and not a refusal of the API. A list has the same words for more rows.
function isSameProblem(problem, error) {
  return ['field', 'text', 'optionKey'].every((part) => problem?.[part] === error[part])
}

export default function Form({ check, error, setError, onSubmit, ...formProps }) {
  const form = useRef(null)
  // How many sends got their answer.
  const [answers, setAnswers] = useState(0)

  useEffect(() => {
    // Not when the person went on to another part of the page in the meantime.
    const { activeElement, body } = document
    if (answers > 0 && (activeElement === body || form.current.contains(activeElement))) {
      focusWrongField(form.current)
    }
  }, [answers])

  // After each change of a value.
  useEffect(() => {
    if (error?.isChecked && !isSameProblem(check(), error)) {
      setError(null)
    }
  })

  // Only the API knows if a value is right that it refused. Its words are about the old one.
  function handleInput(event) {
    if (error?.field && !error.isChecked && event.target.getAttribute('aria-invalid') === 'true') {
      setError(null)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    let sent
    // Drawn at once, so the wrong field is marked. No form: the submit closed it.
    flushSync(() => {
      const problem = check?.()
      if (problem) {
        setError({ ...problem, isChecked: true })
      } else {
        sent = onSubmit()
      }
    })
    focusWrongField(form.current)
    if (sent instanceof Promise) {
      await sent
      setAnswers((count) => count + 1)
    }
  }

  return <form {...formProps} ref={form} noValidate onInput={handleInput} onSubmit={handleSubmit} />
}
