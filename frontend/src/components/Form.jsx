// A form that checks its own fields: without noValidate, the browser would stop it with a
// bubble in its own words and language.
//
// check() returns the wrong fields: a list of { field, text } in the order of the page, only one of
// them, or null. It runs before onSubmit, and sets them as the error of the form (checkedError).
// error and setError: from useSave or useActionError. The words at a field go when it is right
// again, not with the next send: until then, they would say something that is not true.
//
// onSubmit takes no event. It returns the promise of the send, so a field that the API refuses
// gets the focus too, like one that the check finds.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusWrongField } from './focusWrongField'

// The same words at the same field. In a list, optionKey says in which row.
function isSameProblem(one, other) {
  return ['field', 'text', 'optionKey'].every((part) => one[part] === other[part])
}

// The error of a form with these wrong fields, or null for none. It has the field and the text of
// the first one, like an error of the API, and all of them in problems.
function checkedError(problems) {
  return problems.length > 0 ? { ...problems[0], problems, isChecked: true } : null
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

  const findProblems = () => [check?.() ?? []].flat()

  // After each change of a value.
  useEffect(() => {
    if (!error?.isChecked) {
      return
    }
    const problemsNow = findProblems()
    const left = error.problems.filter((old) => problemsNow.some((now) => isSameProblem(old, now)))
    if (left.length < error.problems.length) {
      setError(checkedError(left))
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
    // Drawn at once, so the wrong fields are marked. No form: the submit closed it.
    flushSync(() => {
      const problems = findProblems()
      if (problems.length > 0) {
        setError(checkedError(problems))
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
