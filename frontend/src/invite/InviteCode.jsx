// The invite code on a sticky note, with a round button that copies it, and turns into a check for
// a moment, so nothing under it moves. The button shows only where the browser can copy: on https or
// localhost, not on a phone that opens the dev server by its network address.

import { CheckIcon, CopyIcon } from '../components/icons'
import StatusMessage from '../messages/StatusMessage'
import { useStatusText } from '../messages/useStatusText'

const COPIED = 'Copied'

export default function InviteCode({ code }) {
  const status = useStatusText()
  const isCopied = status.text === COPIED
  const canCopy = Boolean(navigator.clipboard)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      status.showBriefly(COPIED)
    } catch {
      status.show("Can't copy here. Write the code down.")
    }
  }

  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-2">
        {/* In the clear font, because people read it out. As large as fits on one line beside the
            copy button, also for the widest code: 8 times W is 8.27 times as wide as the letter
            size. */}
        <p className="max-w-full min-w-0 -rotate-1 break-all rounded-sm bg-sticky px-3 py-3 text-[clamp(1.25rem,calc((100cqw-4.5rem)/8.5),2.25rem)] font-bold tracking-[0.15em] text-on-sticky">
          {code}
        </p>
        {canCopy && (
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy the code"
            title="Copy the code"
            className="button-icon"
          >
            {isCopied ? <CheckIcon /> : <CopyIcon />}
          </button>
        )}
      </div>
      <StatusMessage text={status.text} className={isCopied ? 'sr-only' : 'mt-2'} />
    </div>
  )
}
