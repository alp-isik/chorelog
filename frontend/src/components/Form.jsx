// A form that checks its own fields: without noValidate, the browser would stop it with a
// bubble in its own words and language. onSubmit takes no event. It sets the error of the
// first wrong field, or sends the values, and a wrong field gets the focus. It returns the
// promise of the send, so a field that the API refuses gets the focus too.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusWrongField } from './focusWrongField'

export default function Form({ onSubmit, ...formProps }) {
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

  async function handleSubmit(event) {
    event.preventDefault()
    let sent
    // Drawn at once, so the wrong field is marked. No form: the submit closed it.
    flushSync(() => {
      sent = onSubmit()
    })
    focusWrongField(form.current)
    if (sent instanceof Promise) {
      await sent
      setAnswers((count) => count + 1)
    }
  }

  return <form {...formProps} ref={form} noValidate onSubmit={handleSubmit} />
}
