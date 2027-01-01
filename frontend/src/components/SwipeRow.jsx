// What swipes sideways in a row of choices: it fades out at an end that has more, and a mouse gets
// an arrow there. The picked choice comes into sight by itself.

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { BackIcon, ForwardIcon } from './icons'
import { showMoreLeft, showMoreRight, showPicked } from './swipeSteps'

// row: the ref of the part that scrolls. picked: the id of the pick, as each new one comes into sight.
// tappedRef: a ref with the id of a choice that was tapped just now, when the row must hold still for it.
// The children are one element with the choices, each a radio button in a label.
export default function SwipeRow({ row, picked, tappedRef, children }) {
  const isDrawn = useRef(false)
  const [moreLeft, setMoreLeft] = useState(false)
  const [moreRight, setMoreRight] = useState(false)

  useLayoutEffect(() => {
    if (!tappedRef || tappedRef.current !== picked) {
      showPicked(row.current, isDrawn.current ? 'auto' : 'instant')
    }
    if (tappedRef) {
      tappedRef.current = null
    }
    isDrawn.current = true
  }, [row, picked, tappedRef])

  const findMore = useCallback(() => {
    const { scrollLeft, scrollWidth, clientWidth } = row.current
    setMoreLeft(scrollLeft > 1)
    setMoreRight(scrollLeft + clientWidth < scrollWidth - 1)
  }, [row])

  // Runs at the start too, and when the font has loaded or the screen turns. A layout effect: it
  // stops before the row is gone.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(findMore)
    observer.observe(row.current)
    observer.observe(row.current.firstElementChild)
    return () => observer.disconnect()
  }, [row, findMore])

  return (
    <div className="relative min-w-0">
      <div
        ref={row}
        onScroll={findMore}
        data-more-left={moreLeft}
        data-more-right={moreRight}
        // Chrome else gives a part that scrolls a tab stop of its own.
        tabIndex={-1}
        className="choice-row"
      >
        {children}
      </div>
      <ScrollButton
        label="Show more to the left"
        isShown={moreLeft}
        onClick={() => showMoreLeft(row.current)}
        className="left-(--arrow-left)"
      >
        <BackIcon />
      </ScrollButton>
      <ScrollButton
        label="Show more to the right"
        isShown={moreRight}
        onClick={() => showMoreRight(row.current)}
        className="right-5"
      >
        <ForwardIcon />
      </ScrollButton>
    </div>
  )
}

// Only for a mouse (choice-row.css): a finger swipes, and the keyboard has the arrow keys. It takes
// no focus, because it goes away at the end of the row. It is only invisible then: a button
// that comes onto the page stops the scroll in Chrome.
//
// The click that reaches the end leaves it there, pale, until the mouse goes: one click more would else
// pick the choice under it.
function ScrollButton({ label, isShown, onClick, className, children }) {
  const [isHeld, setIsHeld] = useState(false)

  function handleClick() {
    setIsHeld(true)
    onClick()
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()}
      onClick={isShown ? handleClick : undefined}
      onMouseLeave={() => setIsHeld(false)}
      aria-label={label}
      aria-disabled={!isShown}
      title={label}
      className={`choice-row-arrow ${isShown || isHeld ? '' : 'invisible'} ${className}`}
    >
      {children}
    </button>
  )
}
