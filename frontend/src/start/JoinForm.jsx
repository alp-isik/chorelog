// Joins a household with an invite code. The code of a join link is in the field from the
// start, and the person still taps "Join household".

import { useState } from 'react'
import { CODE_LENGTH } from '../api/limits'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { checkCode, codeProblem, tidyCode } from '../invite/joinLink'
import { useInvite } from '../invite/useInvite'
import ErrorMessage from '../messages/ErrorMessage'

// linkCode: the code of a join link, or ''.
export default function JoinForm({ linkCode, focusFirst }) {
  const { joinHousehold } = useAuth()
  const invite = useInvite(linkCode)
  const [code, setCode] = useState(linkCode)
  const { error, setError, saving, save } = useSave()
  const isLinkCode = linkCode !== '' && code === linkCode

  function handleSubmit() {
    return save(() => joinHousehold(code), 'Could not join the household.', codeProblem)
  }

  let help = `Ask someone in the household for it. It has ${CODE_LENGTH} characters.`
  if (isLinkCode) {
    help = 'The code came with your invite.'
  }
  if (isLinkCode && invite.stopped) {
    help = `${invite.title}. ${invite.stoppedHelp}`
  }

  return (
    <section className="mt-group">
      <h2 className="font-marker text-2xl font-bold break-words">
        {isLinkCode && invite.name ? `Join ${invite.name}` : 'Join with a code'}
      </h2>
      <Form
        check={() => checkCode(code)}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        {/* No maxLength: a pasted code with spaces or a dash would be cut
            before they are taken out. */}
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
        <button type="submit" aria-disabled={saving} className="button-primary">
          {saving ? 'Joining…' : 'Join household'}
        </button>
      </Form>
    </section>
  )
}
