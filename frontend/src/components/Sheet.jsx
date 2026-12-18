// A sheet over the page, from the bottom of the screen: a native modal
// <dialog>, so the page behind it can't be reached and the focus stays in
// the sheet. It opens when it is drawn, and the part that draws it closes
// it with onClose: the close button, Escape and a tap outside the sheet.
// The focus goes back to the button that opened it, if that is still on
// the page; else the part that draws it moves the focus on.
// The second tap of a double tap on that button lands in the sheet, or on
// the backdrop. With openTap, a tap this soon after it opens and this close
// to the tap that opened it is ignored. A tap anywhere else counts at once:
// a person who knows the sheet aims at a button in it within half a second.

import { useEffect, useId, useRef } from 'react'
import { CloseIcon } from './icons'

export const OPEN_PAUSE_MS = 500
// About the width of a thumb.
const SAME_SPOT_PX = 48

// openTap: the tap that opened the sheet, as { x, y } on the screen, where a
// double tap must do nothing more.
export default function Sheet({ title, onClose, openTap = null, children }) {
  const dialog = useRef(null)
  const openedAt = useRef(0)
  const titleId = useId()

  useEffect(() => {
    const opener = document.activeElement
    const element = dialog.current
    element.showModal()
    openedAt.current = Date.now()
    return () => {
      element.close()
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])

  // Escape: React closes the sheet, so it is not left open in the page.
  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  function isSecondTap(event) {
    if (!openTap || Date.now() - openedAt.current >= OPEN_PAUSE_MS) {
      return false
    }
    const distance = Math.hypot(event.clientX - openTap.x, event.clientY - openTap.y)
    return distance <= SAME_SPOT_PX
  }

  // Runs before every click in the sheet, so it can stop one.
  function handleClickCapture(event) {
    if (isSecondTap(event)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  // A tap on the backdrop lands on the dialog itself, not on its content.
  function handleClick(event) {
    if (event.target === dialog.current) {
      onClose()
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClickCapture={handleClickCapture}
      onClick={handleClick}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border-2 border-b-0 border-ink bg-board bg-(image:--grain) p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="px-5 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="pt-1 font-marker text-3xl font-bold break-words">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="button-icon">
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
