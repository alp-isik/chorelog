// A round button that switches between light and dark. It shows the mode
// it switches to: a moon in light mode, a sun in dark mode.

import { useState } from 'react'
import { chooseTheme, currentTheme } from '../theme'

export default function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme)
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  function handleClick() {
    chooseTheme(nextTheme)
    setTheme(nextTheme)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
    >
      {nextTheme === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-sticky stroke-ink">
      <path
        strokeWidth="1.8"
        strokeLinejoin="round"
        d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
      />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 fill-sticky stroke-ink"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </svg>
  )
}
