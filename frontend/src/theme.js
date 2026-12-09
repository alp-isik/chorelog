// Light or dark. A choice made with the toggle is kept in localStorage.
// With no choice, the system setting decides. index.html sets the theme
// before the page draws, with the same key and colors as here.

const THEME_KEY = 'choresync.theme'

// The phone's browser bar: the same color as the board.
const BAR_COLORS = { light: '#eef2ee', dark: '#1d1b36' }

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
  document.querySelector('meta[name="theme-color"]').content = BAR_COLORS[theme]
}
