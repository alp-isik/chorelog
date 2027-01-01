// The buttons that send the join link of a household: "Share invite" with the phone's share menu,
// where there is one, and "Copy the link", quiet under it. That one says "Link copied" for a
// moment, so nothing under it moves.

import { useHref } from 'react-router'
import { CheckIcon, CopyIcon } from '../components/icons'
import StatusMessage from '../messages/StatusMessage'
import { useStatusText } from '../messages/useStatusText'
import { joinPath } from './joinLink'

const COPIED = 'Link copied'

// name: the household's. isMain: sending the link is what the page or the sheet is for, so
// its first button is blue.
export default function ShareInvite({ name, code, isMain = false }) {
  const status = useStatusText()
  // useHref adds the folder the app is served from, if it has one.
  const link = window.location.origin + useHref(joinPath(code))
  const isCopied = status.text === COPIED
  const canShare = Boolean(navigator.share)
  const mainClass = isMain ? 'button-primary' : 'button-outline w-full py-2.5'

  async function handleShare() {
    status.show(null)
    try {
      await navigator.share({
        title: 'Join us on ChoreLog',
        text: `Join ${name} on ChoreLog with the code ${code}.`,
        url: link,
      })
    } catch (shareError) {
      // The person closed the share menu: nothing more to do.
      if (shareError.name !== 'AbortError') {
        await handleCopy()
      }
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link)
      status.showBriefly(COPIED)
    } catch {
      status.show("Can't share or copy here. Send the code instead.")
    }
  }

  return (
    <div className="mt-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {canShare && (
          <button type="button" onClick={handleShare} className={mainClass}>
            Share invite
          </button>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className={canShare ? 'button-text mx-auto gap-2' : mainClass}
        >
          {canShare && (isCopied ? <CheckIcon /> : <CopyIcon />)}
          {isCopied ? COPIED : 'Copy the link'}
        </button>
      </div>
      <StatusMessage text={status.text} className={isCopied ? 'sr-only' : 'mt-2'} />
    </div>
  )
}
