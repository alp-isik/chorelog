// The invite code on a sticky note, with a round button that copies it. The
// button shows only where the browser can copy: the clipboard works only on
// https or localhost, not on a phone that opens the dev server by its
// network address.

import { useStatusText } from '../useStatusText'
import { CopyIcon } from './icons'
import StatusMessage from './StatusMessage'

export default function InviteCode({ code }) {
  const status = useStatusText()
  const canCopy = Boolean(navigator.clipboard)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      status.showBriefly('Copied')
    } catch {
      status.show("Can't copy here. Write the code down.")
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <p className="inline-block min-w-0 -rotate-1 break-all rounded-sm bg-sticky px-4 py-3 font-marker text-3xl font-bold min-[360px]:px-5 min-[360px]:text-4xl tracking-[0.15em] text-on-sticky">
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
            <CopyIcon />
          </button>
        )}
      </div>
      <StatusMessage text={status.text} className="mt-2" />
    </div>
  )
}
