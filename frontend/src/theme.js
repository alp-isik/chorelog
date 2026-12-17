// Light or dark. A choice made with the toggle is kept in localStorage.
// With no choice, the system setting decides. index.html sets the theme
// before the page draws, with the same key and colors as here.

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

export function chooseTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Site data is blocked: the choice lasts until the page closes.
  }
  document.documentElement.dataset.theme = theme
  for (const tag of document.querySelectorAll('meta[name="theme-color"]')) {
    tag.content = BAR_COLORS[theme]
  }
}
