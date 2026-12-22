// A round button that switches between light and dark. It shows the mode
// it switches to: a moon in light mode, a sun in dark mode. Its size is in px, so
// the header keeps its height with large text.

import { useEffect, useState } from 'react'
import { chooseTheme, currentTheme, followSystemTheme } from '../browser/theme'
import { MoonIcon, SunIcon } from '../components/icons'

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
      className="button-icon size-[40px] [&_svg]:size-[24px]"
    >
      {nextTheme === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}
