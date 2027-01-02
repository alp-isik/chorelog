// The household behind an invite code, for someone who came by a join link:
// { title, name, isMine, stopped, stoppedHelp, loading, error, reload }. title: the invite in words.
// name is null while it loads, when it can't load, and without a code. isMine: they are in that
// household already. stopped: no household has this code, and stoppedHelp says what to do. error:
// it did not load.

import { CODE_LENGTH } from '../api/limits'
import { useFetch } from '../api/useFetch'

export function useInvite(code) {
  const path = code ? `/household/invite/${encodeURIComponent(code)}` : null
  const { data, error, loading, reload } = useFetch(path, { refreshOnReturn: false })
  const name = data?.household.name ?? null
  const stopped = error?.status === 404

  let title = 'You have an invite to a household'
  if (name) {
    title = `You are invited to ${name}`
  }
  let stoppedHelp = 'Ask for a new one.'
  if (stopped) {
    title = 'This invite has stopped working'
  }
  // A link that was cut on its way still works in the chat it came from.
  if (stopped && code.length < CODE_LENGTH) {
    title = 'A part of this link is missing'
    stoppedHelp = 'Open the whole link, or ask for the code.'
  }

  return {
    title,
    name,
    isMine: data?.household.isMine ?? false,
    stopped,
    stoppedHelp,
    loading,
    error: stopped ? null : error,
    reload,
  }
}
