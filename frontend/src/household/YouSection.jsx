// The user's own part of the Household page: log out, and leave the
// household. An owner with others in the household must hand it over
// first; the last one out closes it.

import { useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../auth/useAuth'
import ConfirmStep from './ConfirmStep'

export default function YouSection({ group }) {
  const { user, logout, refreshUser } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const isLastOne = group.members.length === 1
  const mustHandOver = user.role === 'owner' && !isLastOne

  // After the leave, the user has no household, and the guards send them
  // to the start page.
  async function handleLeave() {
    setError(null)
    try {
      await apiRequest('/group/leave', { method: 'POST' })
      await refreshUser()
    } catch (leaveError) {
      setError(leaveError.message)
    }
  }

  let question = `Leave ${group.name}? Your logs stay, but you leave the points list.`
  if (isLastOne) {
    question = `You are the last one here. Leave, and ${group.name} closes: nobody can join it again.`
  }

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">You</h2>
      <p className="mt-1 text-muted">Logged in as {user.username}.</p>
      <button type="button" onClick={logout} className="button-outline mt-3 block">
        Log out
      </button>

      {mustHandOver && (
        <p className="mt-6 text-muted">
          You own this household. To leave it, make someone else the owner first.
        </p>
      )}
      {!mustHandOver && !confirming && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="button-outline mt-6 block border-danger text-danger"
        >
          Leave household
        </button>
      )}
      {!mustHandOver && confirming && (
        <ConfirmStep
          confirmLabel="Leave household"
          danger
          onConfirm={handleLeave}
          onCancel={() => setConfirming(false)}
        >
          {question}
        </ConfirmStep>
      )}
      {error && (
        <p role="alert" className="mt-3 font-bold text-danger">
          {error}
        </p>
      )}
    </section>
  )
}
