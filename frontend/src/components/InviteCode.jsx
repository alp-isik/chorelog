// The invite code on a sticky note, with a button that copies it.
// "Copied" turns back into "Copy the code" after a few seconds.

import { useEffect, useState } from 'react'

const COPY_LABELS = {
  idle: 'Copy the code',
  copied: 'Copied',
  failed: "Can't copy here. Write the code down.",
}

const COPIED_SHOWS_MS = 3000

export default function InviteCode({ code }) {
  // 'idle', 'copied' or 'failed'
  const [copyStatus, setCopyStatus] = useState('idle')
  // The clipboard works only on https or localhost, not on a phone that
  // opens the dev server by its network address.
  const canCopy = Boolean(navigator.clipboard)

  useEffect(() => {
    if (copyStatus !== 'copied') {
      return
    }
    const timer = setTimeout(() => setCopyStatus('idle'), COPIED_SHOWS_MS)
    return () => clearTimeout(timer)
  }, [copyStatus])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <div>
      <p className="inline-block max-w-full -rotate-1 break-all rounded-sm bg-sticky px-5 py-3 font-marker text-3xl font-bold min-[360px]:text-4xl tracking-[0.15em] text-on-sticky">
        {code}
      </p>
      {canCopy && (
        <button type="button" onClick={handleCopy} className="button-outline mt-4 block">
          {COPY_LABELS[copyStatus]}
        </button>
      )}
    </div>
  )
}
