// "Share invite": sends the join link of a household, with the phone's share
// menu where there is one. Else it copies the link. children: more buttons
// in the same row.

import { useHref } from 'react-router'
import StatusMessage from '../messages/StatusMessage'
import { useStatusText } from '../messages/useStatusText'
import { joinPath } from './joinLink'

export default function ShareInvite({ name, code, children }) {
  const status = useStatusText()
  // useHref adds the folder the app is served from, if it has one.
  const link = window.location.origin + useHref(joinPath(code))

  async function handleShare() {
    status.show(null)
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join us on ChoreLog',
          text: `Join ${name} on ChoreLog with the code ${code}.`,
          url: link,
        })
        return
      } catch (shareError) {
        // The person closed the share menu: nothing more to do.
        if (shareError.name === 'AbortError') {
          return
        }
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      status.showBriefly('Link copied')
    } catch {
      status.show("Can't share or copy here. Send the code instead.")
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleShare} className="button-outline">
          Share invite
        </button>
        {children}
      </div>
      <StatusMessage text={status.text} className="mt-2" />
    </div>
  )
}
