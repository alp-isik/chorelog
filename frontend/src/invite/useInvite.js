// The household behind an invite code, for someone who came by a join link:
// { name, stopped }. name is null while it loads, when it can't load, and
// without a code. stopped: no household has this code.

import { useFetch } from '../api/useFetch'

export function useInvite(code) {
  const path = code ? `/group/invite/${encodeURIComponent(code)}` : null
  const invite = useFetch(path, { refreshOnReturn: false })
  return {
    name: invite.data?.household.name ?? null,
    stopped: invite.error?.status === 404,
  }
}
