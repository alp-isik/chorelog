// "Are you sure?" for a household change: what will happen, the action
// and Cancel. A danger action (remove, leave) gets a red button.

import { useState } from 'react'

export default function ConfirmStep({
  children,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}) {
  const [busy, setBusy] = useState(false)

  async function handleConfirm() {
    setBusy(true)
    await onConfirm()
    setBusy(false)
  }

  let confirmClass = 'button-outline border-marker bg-marker text-on-marker'
  if (danger) {
    confirmClass = 'button-outline border-danger text-danger'
  }

  return (
    <div className="mt-3 rounded-lg border-2 border-ink bg-paper p-4">
      <p>{children}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={handleConfirm} disabled={busy} className={confirmClass}>
          {confirmLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="button-outline">
          Cancel
        </button>
      </div>
    </div>
  )
}
