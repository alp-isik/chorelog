// A round button that switches between light and dark. It shows the mode
// it switches to: a moon in light mode, a sun in dark mode.

import { useEffect, useState } from 'react'
import { chooseTheme, currentTheme, followSystemTheme } from '../theme'
import { MoonIcon, SunIcon } from './icons'

export default function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme)
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  useEffect(() => followSystemTheme(setTheme), [])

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
      className="button-icon"
    >
      {nextTheme === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}
