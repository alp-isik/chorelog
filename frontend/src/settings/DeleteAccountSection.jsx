// Delete your account, with the current password: the last row in the settings, and a quiet link on
// /start for someone in no household. The delete also leaves the household. The logs stay there,
// or go with it when this is the last person in it. After it, the app logs out. An owner with
// others in the household must hand it over first, on People: then this section says so.

import { useId, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { accountProblem, checkCurrentPassword } from '../auth/accountChecks'
import { deletedText, isLastOne, mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import CancelButton from '../components/CancelButton'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { TrashIcon } from '../components/icons'
import PageLink from '../components/PageLink'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import { showsPoints } from '../points/pointsShown'
import CardHeading from '../components/CardHeading'

function warningText(user, members) {
  if (isLastOne(members)) {
    return `Your account closes for good. ${deletedText(user.household.name)}`
  }
  if (user.household) {
    return `Your account closes for good, and you leave ${user.household.name}. Your logs stay there, under the name "Deleted member"${showsPoints(user) ? ', but you leave the points list' : ''}. To only move out, tap "Leave household" on People.`
  }
  return 'Your account closes for good. Your logs in a household you left stay there, under the name "Deleted member".'
}

// members: everyone in the household, or undefined while they load. onRefused loads them again, as in
// LeaveRow. Someone in no household has neither.
export default function DeleteAccountSection({ members, onRefused }) {
  const { user, endSession } = useAuth()
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const warningId = useId()
  const { isOpen, open, close, openButton } = useOpenPart(() => {
    setCurrent('')
    setError(null)
  })

  const check = () => checkCurrentPassword(current)

  async function handleSubmit() {
    const deleted = await save(
      async () => {
        await apiRequest('/auth/me', {
          method: 'DELETE',
          body: { currentPassword: current, deletesHousehold: isLastOne(members) },
        })
        endSession('Your account is deleted.')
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
      <section className="page-card pb-2">
        <DeleteHeading />
        <p className="mt-part break-words text-muted">
          You own {user.household.name}. To delete your account, make someone else the owner first:
          tap their name on People.
        </p>
        <PageLink to="/people">Go to People</PageLink>
      </section>
    )
  }

  if (!isOpen && !user.household) {
    return (
      <button
        ref={openButton}
        type="button"
        onClick={open}
        className="button-text mx-auto font-normal text-muted"
      >
        Delete account
      </button>
    )
  }

  if (!isOpen) {
    return (
      <section className="page-card">
        <button ref={openButton} type="button" onClick={open} className="button-row text-danger">
          Delete account
          <TrashIcon />
        </button>
      </section>
    )
  }

  return (
    <section className={user.household ? 'page-card pb-[16px]' : 'card mt-part'}>
      <DeleteHeading />
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSubmit}
        className="mt-3 space-y-4"
      >
        <p id={warningId} className="break-words">
          {warningText(user, members)} Your email is removed, so you can sign up with it again.
        </p>
        <FormField
          label="Current password"
          field="current"
          error={error}
          type="password"
          autoComplete="current-password"
          required
          // The form opens after a tap on "Delete account", which goes away. The focus skips the
          // warning, so the field points to it, and a screen reader reads it with the field.
          autoFocus
          describedBy={warningId}
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
        <ErrorMessage text={error?.field ? null : error?.text} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" aria-disabled={saving} className="button-danger">
            {saving ? 'Deleting…' : 'Delete my account'}
          </button>
          <CancelButton onCancel={close} saving={saving} />
        </div>
      </Form>
    </section>
  )
}

function DeleteHeading() {
  return <CardHeading>Delete account</CardHeading>
}
