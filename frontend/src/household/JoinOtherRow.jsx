// The row "Join another household", over "Leave household". It opens a field for the code in the same
// place, and then asks with the names of both. An owner with others in the household must hand it
// over before: LeaveRow says how.

import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import CancelButton from '../components/CancelButton'
import ConfirmStep from '../components/ConfirmStep'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { ForwardIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import { checkCode, codeProblem, tidyCode } from '../invite/joinLink'
import ErrorMessage from '../messages/ErrorMessage'
import { useSwitchHousehold } from './useSwitchHousehold'

// linkCode: the code of an invite link that they came with, or ''. Then the field is open.
export default function JoinOtherRow({ members, linkCode, onRefused }) {
  const { user } = useAuth()
  const [code, setCode] = useState(linkCode)
  // The name behind the code, once it is checked.
  const [name, setName] = useState(null)
  const { isOpen, open, close, openButton } = useOpenPart(() => {
    setCode('')
    setName(null)
  }, linkCode !== '')

  if (mustHandOver(user, members)) {
    return null
  }

  // What stands in the place of the row needs more room under it.
  return (
    <div className={`mt-4 border-t-2 border-ink/15 ${isOpen ? 'pt-[4px]' : '-mb-[12px]'}`}>
      {!isOpen && (
        <button ref={openButton} type="button" onClick={open} className="button-row">
          Join another household
          <ForwardIcon />
        </button>
      )}
      {isOpen && name === null && (
        <CodeForm
          code={code}
          setCode={setCode}
          linkCode={linkCode}
          onFound={setName}
          onCancel={close}
        />
      )}
      {isOpen && name !== null && (
        <Question
          code={code}
          name={name}
          members={members}
          onRefused={onRefused}
          onCancel={close}
        />
      )}
    </div>
  )
}

// onFound(name): a household has this code.
function CodeForm({ code, setCode, linkCode, onFound, onCancel }) {
  const { error, setError, saving, save } = useSave()
  const box = useRef(null)

  // Near the end of the screen, the buttons would open behind the tab bar.
  useEffect(() => {
    box.current.scrollIntoView({ block: 'nearest' })
  }, [])

  async function handleSubmit() {
    let household
    const isAnswered = await save(
      async () => {
        const data = await apiRequest(`/household/invite/${encodeURIComponent(code)}`)
        household = data.household
      },
      'Could not check the code.',
      codeProblem,
    )
    if (!isAnswered) {
      return
    }
    if (household.isMine) {
      setError({ field: 'code', text: `You are in ${household.name} already. This is its code.` })
      return
    }
    onFound(household.name)
  }

  return (
    <div ref={box}>
      <Form
        check={() => checkCode(code)}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        {/* No maxLength: a pasted code with a dash would be cut before it is taken out. */}
        <FormField
          label="Invite code"
          required
          autoFocus={code === ''}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          field="code"
          error={error}
          readOnly={saving}
          value={code}
          onChange={(event) => setCode(tidyCode(event.target.value))}
        />
        <p className="text-muted">
          {code !== '' && code === linkCode
            ? 'The code came with your invite.'
            : 'Ask someone in the other household for it.'}
        </p>
        <ErrorMessage text={error?.field ? null : error?.text} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" aria-disabled={saving} className="button-primary w-auto grow">
            {saving ? 'Checking…' : 'Next'}
          </button>
          <CancelButton onCancel={onCancel} saving={saving} />
        </div>
      </Form>
    </div>
  )
}

function Question({ code, name, members, onRefused, onCancel }) {
  const { question, oldHome, deletesHousehold, leaveAndJoin, error } = useSwitchHousehold({
    code,
    name,
    members,
    onRefused,
  })

  return (
    <>
      <ConfirmStep
        confirmLabel="Leave and join"
        danger={deletesHousehold}
        onConfirm={leaveAndJoin}
        onCancel={onCancel}
      >
        {question} {oldHome}
      </ConfirmStep>
      <ErrorMessage text={error?.text} className="mt-3" />
    </>
  )
}
