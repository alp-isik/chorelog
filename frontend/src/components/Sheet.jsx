// A sheet over the page, from the bottom of the screen, or on a wide window in the middle: a native modal
// <dialog>, so the page behind it can't be reached and the focus stays in the sheet. It opens when it is
// drawn, and the part that draws it closes it with onClose: the close button, Escape, a tap outside the
// sheet and the phone's Back (backSteps.js). When the person typed something, the sheet asks first. The
// focus goes back to the button that opened it, if that is still on the page; else the part that draws it
// moves the focus on.
//
// A sheet with steps (the log sheet) is tall: it has one height, and its heading and its last button stay
// in view, so nothing in it moves from one step to the next. A sheet stands on the bottom of the screen,
// so one that grows moves all that is in it: a full one has no room to grow. A small sheet can open on top
// of it: events of that one are not for this one.

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { addBackStep } from '../browser/backSteps'
import ConfirmStep from './ConfirmStep'
import { BackIcon, CloseIcon } from './icons'
import './sheet-wide.css'

// tall: one height for every step, and only the part in the middle scrolls.
// full: as high as a sheet can be, from the start.
// titleRef: to move the focus to the title.
// onBack: what an arrow before the title does. Without it there is no arrow.
// tools: a button beside the cross. line: what stands under the title.
// footer: the last button. A form can have it in a .sheet-footer of its own, as its last part.
// keepsFooter: the footer stays in sight also where all of the sheet scrolls, on a low screen or with
// large text.
// toast: a message over the sheet, outside the part that scrolls, which would hide it.
// keepsText: the part that draws it saves what was typed when it closes, so there is nothing to ask.
export default function Sheet({
  title,
  onClose,
  tall = false,
  full = false,
  titleRef,
  onBack,
  tools,
  line,
  footer,
  keepsFooter = false,
  toast,
  keepsText = false,
  children,
}) {
  const dialog = useRef(null)
  const [asking, setAsking] = useState(false)
  // The text each field had when the person came to it.
  const startTexts = useRef(new Map())
  const lastField = useRef(null)
  const titleId = useId()

  // A field that is not on the page any more has nothing to lose.
  function hasNewText() {
    for (const [field, startText] of startTexts.current) {
      if (field.isConnected && field.value !== startText) {
        return true
      }
    }
    return false
  }

  // Returns true when the sheet stays open, to ask.
  function tryToClose() {
    if (!keepsText && hasNewText()) {
      setAsking(true)
      return true
    }
    onClose()
    return false
  }

  // Back can come long after the effect ran. It must call the newest onClose.
  const handleBack = useEffectEvent(tryToClose)

  useEffect(() => {
    const opener = document.activeElement
    const element = dialog.current
    element.showModal()
    const removeBackStep = addBackStep(() => handleBack())
    return () => {
      removeBackStep()
      element.close()
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])

  // Only a text field counts: a search is not something to lose. A small sheet on top looks
  // after its own fields.
  function handleFocus({ target }) {
    if (target.type !== 'text' || target.closest('dialog') !== dialog.current) {
      return
    }
    lastField.current = target
    if (!startTexts.current.has(target)) {
      startTexts.current.set(target, target.value)
    }
  }

  // Escape: React closes the sheet, so it is not left open in the page.
  function handleCancel(event) {
    // React sends it here too from a small sheet on top.
    if (event.target !== dialog.current) {
      return
    }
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
      className={`sheet mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border-2 border-b-0 border-ink bg-board bg-(image:--grain) p-0 text-ink backdrop:bg-(--backdrop) ${tall ? 'sheet-tall' : ''} ${full ? 'sheet-full' : ''} ${keepsFooter ? 'sheet-keeps-footer' : ''}`}
    >
      <div className="sheet-content">
        <div className="sheet-head">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              title="Back"
              className="sheet-back button-icon"
            >
              <BackIcon />
            </button>
          )}
          <h2 ref={titleRef} id={titleId} tabIndex={-1} className="sheet-title">
            {title}
          </h2>
          <div className="sheet-tools">
            {tools}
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
        </div>
        {line}
        {asking && (
          <ConfirmStep confirmLabel="Throw away" danger onConfirm={onClose} onCancel={keepTyping}>
            Throw away what you typed?
          </ConfirmStep>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
      {toast}
    </dialog>
  )
}
