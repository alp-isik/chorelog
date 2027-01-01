// The input of a password (FormField), with a button in it that shows what is typed, and hides it
// again. The id of its label is the one of the input with "-label" (FormField).

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { EyeIcon, EyeOffIcon } from './icons'

// The browser must not change a shown password, or check its spelling.
const AS_TYPED = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }

export default function PasswordInput({ className, ...inputProps }) {
  const input = useRef(null)
  const [isShown, setIsShown] = useState(false)
  const label = isShown ? 'Hide password' : 'Show password'

  function handleClick() {
    const { selectionStart, selectionEnd } = input.current
    flushSync(() => setIsShown(!isShown))
    // Another type of input puts the cursor at the start.
    input.current.setSelectionRange(selectionStart, selectionEnd)
  }

  return (
    <div className="relative">
      <input
        {...AS_TYPED}
        {...inputProps}
        ref={input}
        type={isShown ? 'text' : 'password'}
        className={`${className} pr-[50px]`}
      />
      <button
        type="button"
        // The field keeps the focus, so the keyboard of a phone stays open.
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleClick}
        aria-label={label}
        aria-describedby={`${inputProps.id}-label`}
        title={label}
        className="button-icon button-icon-quiet absolute top-1/2 right-[2px] -translate-y-1/2"
      >
        {isShown ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  )
}
