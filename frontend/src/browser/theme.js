// Light or dark. A choice made with the toggle is kept in localStorage.
// With no choice, the system setting decides, also when it changes while the
// app is open. index.html sets the theme before the page draws, with the same
// key and colors as here.

const THEME_KEY = 'chorelog.theme'

// The phone's browser bar: the same color as the board. index.html has one
// theme-color tag for a light system and one for a dark one. Both get the
// color, so the bar follows the app's mode, not the system setting.
const BAR_COLORS = { light: '#fff8ed', dark: '#1d1b36' }

export function currentTheme() {
  if (document.documentElement.dataset.theme === 'dark') {
    return 'dark'
  }
  return 'light'
}

// A browser that blocks site data: the choice lasts until the page closes.
let choiceInMemory = null

function hasChoice() {
  if (choiceInMemory !== null) {
    return true
  }
  try {
    return localStorage.getItem(THEME_KEY) !== null
  } catch {
    return false
  }
}

function showTheme(theme) {
  document.documentElement.dataset.theme = theme
  for (const tag of document.querySelectorAll('meta[name="theme-color"]')) {
    tag.content = BAR_COLORS[theme]
  }
}

export function chooseTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    choiceInMemory = theme
  }
  showTheme(theme)
}

// Follows the system setting while nobody has used the toggle. onChange gets
// the new theme. Returns a function that stops it.
export function followSystemTheme(onChange) {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

  function handleChange() {
    if (hasChoice()) {
      return
    }
    const theme = systemDark.matches ? 'dark' : 'light'
    showTheme(theme)
    onChange(theme)
  }

  systemDark.addEventListener('change', handleChange)
  return () => systemDark.removeEventListener('change', handleChange)
}
