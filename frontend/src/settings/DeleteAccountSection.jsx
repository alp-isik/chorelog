// Delete your account, with the current password: a row in the settings, and a
// quiet link on /start for someone in no household. It leaves the household
// first. An owner with others must hand it over first, on People:
// then this section says so. The logs stay in the household, or go with it when this is the last
// person in it. After it, the app logs out.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword } from '../auth/accountChecks'
import { deletedText, isLastOne, mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { TrashIcon } from '../components/icons'
import PageLink from '../components/PageLink'
import ErrorMessage from '../messages/ErrorMessage'

// members: everyone in the household, or undefined while they load. onRefused loads them again, as in
// LeaveSection. Both are not used without a household.
export default function DeleteAccountSection({ members, onRefused }) {
  const { user, endSession } = useAuth()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)
  const warningId = useId()

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setCurrent('')
      setError(null)
    })
    openButton.current.focus()
  }

  const check = () => checkCurrentPassword(current)

  async function handleSubmit() {
    const deleted = await save(
      async () => {
        await apiRequest('/auth/me', {
          method: 'DELETE',
          body: { currentPassword: current, deletesHousehold: isLastOne(members) },
        })
        endSession()
      },
      'Could not delete your account.',
      (deleteError) => accountProblem(deleteError, ['current']),
    )
    if (!deleted) {
      await onRefused?.()
    }
  }

  if (mustHandOver(user, members)) {
    return (
      <section className="card mt-4">
        <h3 className="font-marker text-xl font-bold">Delete account</h3>
        <p className="mt-1 break-words text-muted">
          You own {user.group.name}. To delete your account, make someone else the owner first.
        </p>
        <PageLink to="/people">Go to People</PageLink>
      </section>
    )
  }

  if (!open && !user.group) {
    return (
      <button
        ref={openButton}
        type="button"
        onClick={() => setOpen(true)}
        className="button-text mx-auto mt-8 text-danger"
      >
        Delete account
      </button>
    )
  }

  if (!open) {
    return (
      <section className="card mt-4 py-[4px]">
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          className="button-row text-danger"
        >
          Delete account
          <TrashIcon />
        </button>
      </section>
    )
  }

  // In the settings, it is a part of "You".
  const Heading = user.group ? 'h3' : 'h2'

  let warning =
    'Your account closes for good. Your logs in a household you left stay there, under the name "Deleted member".'
  if (user.group) {
    warning = `Your account closes for good, and you leave ${user.group.name}. Your logs and their points stay there, under the name "Deleted member".`
  }
  if (isLastOne(members)) {
    warning = `Your account closes for good. ${deletedText(user.group.name)}`
  }

  return (
    <section className={`card ${user.group ? 'mt-4' : 'mt-8'}`}>
      <Heading className="font-marker text-xl font-bold">Delete account</Heading>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        <p id={warningId} className="break-words">
          {warning} Your email is removed, so you can sign up with it again.
        </p>
        <FormField
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          // The form opens after a tap on "Delete account", which goes away. The focus skips the
          // warning, so the field points to it, and a screen reader reads it with the field.
          autoFocus
          describedBy={warningId}
          field="current"
          error={error}
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" aria-disabled={saving} className="button-danger">
            {saving ? 'Deleting…' : 'Delete my account'}
          </button>
          <button type="button" onClick={close} className="button-outline">
            Cancel
          </button>
        </div>
      </Form>
    </section>
  )
}
