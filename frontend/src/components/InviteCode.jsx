// The invite code on a sticky note, with a button that copies it.

import { useState } from 'react'

const COPY_LABELS = {
  idle: 'Copy the code',
  copied: 'Copied',
  failed: "Can't copy here. Write the code down.",
}

export default function InviteCode({ code }) {
  // 'idle', 'copied' or 'failed'
  const [copyStatus, setCopyStatus] = useState('idle')
  // The clipboard works only on https or localhost, not on a phone that
  // opens the dev server by its network address.
  const canCopy = Boolean(navigator.clipboard)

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
      <p className="inline-block -rotate-1 rounded-sm bg-sticky px-5 py-3 font-marker text-4xl font-bold tracking-[0.15em] text-on-sticky">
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
