// The household with its people, from /household: what useFetch gives, and reloadWithUser. An owner can
// change your role while your app is open. When the people say another role than the app holds, the
// user is loaded again, so the whole app follows.

import { useEffect, useEffectEvent } from 'react'
import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'

export function useHousehold() {
  const { user, refreshUser } = useAuth()
  const household = useFetch('/household')
  const members = household.data?.household.members

  const checkMyRole = useEffectEvent(() => {
    const me = members?.find((member) => member.id === user.id)
    if (me && me.role !== user.role) {
      refreshUser()
    }
  })
  useEffect(() => checkMyRole(), [members])

  // After a change of your own role, or a leave or a delete that was refused: the people and your
  // role can be others by now.
  async function reloadWithUser() {
    household.reload()
    await refreshUser()
  }

  return { ...household, reloadWithUser }
}
