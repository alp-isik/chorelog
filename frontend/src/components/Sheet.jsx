// A sheet over the page, from the bottom of the screen: a native modal
// <dialog>, so the page behind it can't be reached and the focus stays in
// the sheet. It opens when it is drawn, and the part that draws it closes
// it with onClose: the close button, Escape, a tap outside the sheet and the
// phone's Back (sheetHistory.js). When the person typed something, the sheet
// asks first. The focus goes back to the button that opened it, if that is
// still on the page; else the part that draws it moves the focus on.

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import ConfirmStep from './ConfirmStep'
import { CloseIcon } from './icons'
import { addSheetStep } from './sheetHistory'

export default function Sheet({ title, onClose, children }) {
  const dialog = useRef(null)
  const [asking, setAsking] = useState(false)
  // The text each field had when the person came to it.
  const startTexts = useRef(new Map())
  const lastField = useRef(null)
  const titleId = useId()

  // Returns true when the sheet stays open, to ask.
  function tryToClose() {
    const fields = [...startTexts.current]
    if (fields.some(([field, text]) => field.isConnected && field.value !== text)) {
      setAsking(true)
      return true
    }
    onClose()
    return false
  }

  const handleBack = useEffectEvent(tryToClose)

  useEffect(() => {
    const opener = document.activeElement
    const element = dialog.current
    element.showModal()
    const removeSheetStep = addSheetStep(() => handleBack())
    return () => {
      removeSheetStep()
      element.close()
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])

  // A search is not something to lose.
  function handleFocus({ target }) {
    if (target.type !== 'text') {
      return
    }
    lastField.current = target
    if (!startTexts.current.has(target)) {
      startTexts.current.set(target, target.value)
    }
  }

  // Escape: React closes the sheet, so it is not left open in the page.
  function handleCancel(event) {
    event.preventDefault()
    tryToClose()
  }

  // A second Escape or Back in a row closes the dialog in the browser, and
  // that can't be stopped. A sheet that still has to ask opens again.
  function handleClosedByBrowser() {
    if (!dialog.current.open && tryToClose()) {
      dialog.current.showModal()
    }
  }

  // A tap on the backdrop lands on the dialog itself, not on its content.
  function handleClick(event) {
    if (event.target === dialog.current) {
      tryToClose()
    }
  }

  function keepTyping() {
    flushSync(() => setAsking(false))
    lastField.current.focus()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClose={handleClosedByBrowser}
      onClick={handleClick}
      onFocus={handleFocus}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border-2 border-b-0 border-ink bg-board bg-(image:--grain) p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="px-5 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 pt-1 font-marker text-3xl font-bold break-words">
            {title}
          </h2>
          <button
            type="button"
            onClick={tryToClose}
            aria-label="Close"
            title="Close"
            className="button-icon"
          >
            <CloseIcon />
          </button>
        </div>
        {asking && (
          <ConfirmStep confirmLabel="Throw away" danger onConfirm={onClose} onCancel={keepTyping}>
            Throw away what you typed?
          </ConfirmStep>
        )}
        {children}
      </div>
    </dialog>
  )
}
