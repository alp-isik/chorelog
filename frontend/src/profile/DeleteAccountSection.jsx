// Delete your account, with the current password. It leaves the household
// first. An owner with others must hand it over first, on the Household page:
// then this section says so. The logs stay in the household. After it, the app
// logs out.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { apiRequest } from '../api'
import { mustHandOver } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { useSave } from '../useSave'

export default function DeleteAccountSection({ group }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const { error, setError, saving, save } = useSave()
  const openButton = useRef(null)
  const warningId = useId()
  const errorId = useId()

  // The form goes away: the focus goes back to the button that opened it.
  function close() {
    flushSync(() => {
      setOpen(false)
      setCurrent('')
      setError(null)
    })
    openButton.current.focus()
  }

  function handleSubmit(event) {
    event.preventDefault()
    save(async () => {
      await apiRequest('/auth/me', { method: 'DELETE', body: { currentPassword: current } })
      logout()
    }, 'Could not delete your account.')
  }

  if (mustHandOver(user, group.members)) {
    return (
      <section className="mt-12">
        <h2 className="font-marker text-2xl font-bold">Delete account</h2>
        <p className="mt-1 text-muted">
          You own {group.name}. To delete your account, make someone else the owner first.
        </p>
        <Link
          to="/household"
          state={{ back: '/profile/settings' }}
          className="button-outline mt-3 inline-block"
        >
          Go to the household
        </Link>
      </section>
    )
  }

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">Delete account</h2>
      {!open && (
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          className="button-danger mt-3 block"
        >
          Delete account
        </button>
      )}
      {open && (
        <form
          onSubmit={handleSubmit}
          className="mt-3 space-y-4 rounded-lg border-2 border-ink bg-paper p-4"
        >
          <p id={warningId} className="break-words">
            Your account closes for good, and you leave {group.name}. Your logs and their points
            stay there, under the name "Deleted member". Your email is removed, so you can sign up
            with it again.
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
            errorId={error ? errorId : undefined}
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <ErrorMessage id={errorId} text={error} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" aria-disabled={saving} className="button-danger">
              {saving ? 'Deleting…' : 'Delete my account'}
            </button>
            <button type="button" onClick={close} className="button-outline">
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
