// A form that checks its own fields: without noValidate, the browser would stop it with a
// bubble in its own words and language. onSubmit takes no event. It sets the error of the
// first wrong field, or sends the values, and a wrong field gets the focus.

import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { focusWrongField } from './focusWrongField'

export default function Form({ onSubmit, ...formProps }) {
  const form = useRef(null)

  function handleSubmit(event) {
    event.preventDefault()
    // Drawn at once, so the wrong field is marked. No form: the submit closed it.
    flushSync(() => void onSubmit())
    focusWrongField(form.current)
  }

  return <form {...formProps} ref={form} noValidate onSubmit={handleSubmit} />
}
