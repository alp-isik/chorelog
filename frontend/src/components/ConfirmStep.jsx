// "Are you sure?" before a change: what will happen, the action and Cancel.
// A danger action (remove, leave, delete) gets a red button. The focus
// moves to the question when it opens: the button that opened it is often
// gone. The part that shows it moves the focus on when it closes.
//
// While the action runs, both buttons stay in place and ignore taps
// (aria-disabled): a disabled button would drop the focus.

import { useEffect, useRef, useState } from 'react'

export default function ConfirmStep({
  children,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}) {
  const [busy, setBusy] = useState(false)
  const question = useRef(null)

  useEffect(() => {
    question.current.focus()
  }, [])

  async function handleConfirm() {
    if (busy) {
      return
    }
    setBusy(true)
    await onConfirm()
    setBusy(false)
  }

  function handleCancel() {
    if (busy) {
      return
    }
    onCancel()
  }

  let confirmClass = 'button-outline border-marker bg-marker text-on-marker'
  if (danger) {
    confirmClass = 'button-danger'
  }

  return (
    <div className="mt-3 rounded-lg border-2 border-ink bg-paper p-4">
      <p ref={question} tabIndex={-1} className="break-words">
        {children}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={handleConfirm} aria-disabled={busy} className={confirmClass}>
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          aria-disabled={busy}
          className="button-outline"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
