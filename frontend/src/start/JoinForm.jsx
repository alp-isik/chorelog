// Joins a household with an invite code. The code of a join link is in the field from the
// start, and the person still taps "Join household".

import { useState } from 'react'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { tidyCode } from '../invite/joinLink'
import { useInvite } from '../invite/useInvite'
import ErrorMessage from '../messages/ErrorMessage'

const CODE_LENGTH = 8

// linkCode: the code of a join link, or ''.
export default function JoinForm({ linkCode, focusFirst, onJoined }) {
  const invite = useInvite(linkCode)
  const [code, setCode] = useState(linkCode)
  const [error, setError] = useActionError()
  const [sending, setSending] = useState(false)
  const isLinkCode = linkCode !== '' && code === linkCode

  function check() {
    if (code.length !== CODE_LENGTH) {
      return { field: 'code', text: `The code has ${CODE_LENGTH} letters and digits.` }
    }
    return null
  }

  async function handleSubmit() {
    if (sending) {
      return
    }
    setError(null)
    setSending(true)
    try {
      await apiRequest('/group/join', { method: 'POST', body: { inviteCode: code } })
      // The guards open the household when the user is loaded again.
      await onJoined()
    } catch (joinError) {
      if (joinError.status === 400) {
        // In a household already: the answer of the first try got lost.
        await onJoined()
      }
      // 404: no household has this code.
      const field = joinError.status === 404 ? 'code' : undefined
      setError({ field, ...actionError(joinError) })
    }
    setSending(false)
  }

  let help = `Ask someone in the household for it. It has ${CODE_LENGTH} characters.`
  if (isLinkCode) {
    help = 'The code came with your invite.'
  }
  if (isLinkCode && invite.stopped) {
    help = 'This invite has stopped working. Ask for a new one.'
  }

  return (
    <section className="mt-5">
      <h2 className="font-marker text-2xl font-bold break-words">
        {isLinkCode && invite.name ? `Join ${invite.name}` : 'Join with a code'}
      </h2>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        {/* No maxLength: a pasted code with spaces around it would be cut
            before the spaces are trimmed. */}
        <FormField
          label="Invite code"
          required
          autoFocus={focusFirst}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          field="code"
          error={error}
          value={code}
          onChange={(event) => setCode(tidyCode(event.target.value))}
        />
        <p className="text-muted">{help}</p>
        <ErrorMessage text={error?.field ? null : error?.text} />
        <button type="submit" aria-disabled={sending} className="button-primary">
          {sending ? 'Joining…' : 'Join household'}
        </button>
      </Form>
    </section>
  )
}
