// Is there nothing to edit in this household: no chore, and no archived one? { loading, isEmpty }.
// Edit mode on Chores then leaves out its row of choices. The archived ones load only for an admin,
// and only while the list is empty: in most homes, never.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'

// chores: the chores of the API, or undefined while they load.
export function useNoChoresEver(chores, canEdit) {
  // Once there was a chore, the row stays: the last one may just be archived.
  const [hadChores, setHadChores] = useState(false)
  if (!hadChores && chores?.length > 0) {
    setHadChores(true)
  }
  const mustAsk = canEdit && chores?.length === 0 && !hadChores
  const archived = useFetch(mustAsk ? '/chores/archived' : null, { refreshOnReturn: false })

  return {
    loading: archived.loading,
    isEmpty: mustAsk && archived.data?.chores.length === 0,
  }
}
