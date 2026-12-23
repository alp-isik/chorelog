// A row of choices that swipes sideways, with one of them picked: which chores show, and the
// month on Stats. It fades out at an end that has more, and a mouse gets an arrow there. The
// choices are radio buttons: Tab stops once at the row, and the arrow keys pick.

import { useId, useLayoutEffect, useRef, useState } from 'react'
import { BackIcon, ForwardIcon } from './icons'

// How much of its neighbors shows beside the picked choice, so the row looks cut off there.
const PEEK_PX = 56

// Scrolls the row only as far as the picked choice needs. behavior: 'instant', or 'auto' for
// the one of the style sheet.
function showPicked(row, behavior) {
  const choice = row.querySelector(':checked').parentElement
  const mostLeft = choice.offsetLeft - PEEK_PX
  const leastLeft = choice.offsetLeft + choice.offsetWidth + PEEK_PX - row.clientWidth
  // A choice wider than the row shows its start.
  row.scrollTo({ left: Math.min(Math.max(row.scrollLeft, leastLeft), mostLeft), behavior })
}

// legend: what the choice is for, for screen readers. choices: [{ id, name }]. picked: an id.
export default function ChoiceRow({ legend, choices, picked, onPick, className = '' }) {
  const name = useId()
  const row = useRef(null)
  const isDrawn = useRef(false)
  const [moreLeft, setMoreLeft] = useState(false)
  const [moreRight, setMoreRight] = useState(false)

  useLayoutEffect(() => {
    showPicked(row.current, isDrawn.current ? 'auto' : 'instant')
    isDrawn.current = true
  }, [picked])

  function findMore() {
    const { scrollLeft, scrollWidth, clientWidth } = row.current
    setMoreLeft(scrollLeft > 1)
    setMoreRight(scrollLeft + clientWidth < scrollWidth - 1)
  }

  // Runs at the start too, and when the font has loaded or the screen turns. A layout effect: it
  // stops before the row is gone.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(findMore)
    observer.observe(row.current)
    observer.observe(row.current.firstElementChild)
    return () => observer.disconnect()
  }, [])

  function scrollOn(direction) {
    row.current.scrollBy({ left: direction * row.current.clientWidth * 0.7 })
  }

  return (
    // min-w-0: a fieldset is else as wide as all its choices. It reaches the edges of the screen.
    <fieldset className={`relative -mx-5 min-w-0 ${className}`}>
      <legend className="sr-only">{legend}</legend>
      <div
        ref={row}
        onScroll={findMore}
        data-more-left={moreLeft}
        data-more-right={moreRight}
        className="choice-row"
      >
        <div className="flex w-max gap-2 px-5 py-1">
          {choices.map((choice) => (
            <label key={choice.id ?? 'all'} className="choice choice-low">
              <input
                type="radio"
                name={name}
                checked={choice.id === picked}
                onChange={() => onPick(choice.id)}
                className="sr-only"
              />
              {choice.name}
            </label>
          ))}
        </div>
      </div>
      <ScrollButton
        label="Show more to the left"
        isShown={moreLeft}
        onClick={() => scrollOn(-1)}
        className="left-1"
      >
        <BackIcon />
      </ScrollButton>
      <ScrollButton
        label="Show more to the right"
        isShown={moreRight}
        onClick={() => scrollOn(1)}
        className="right-1"
      >
        <ForwardIcon />
      </ScrollButton>
    </fieldset>
  )
}

// Only for a mouse (index.css): a finger swipes, and the keyboard has the arrow keys. It takes
// no focus, because it goes away at the end of the row. It is only invisible then: a button
// that comes onto the page stops the scroll in Chrome.
function ScrollButton({ label, isShown, onClick, className, children }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`choice-row-arrow ${isShown ? '' : 'invisible'} ${className}`}
    >
      {children}
    </button>
  )
}
