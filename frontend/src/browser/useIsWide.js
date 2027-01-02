// Is the window wide enough for the page of a computer? Only for what is another part there: a change of
// size or place is the class wide: (styles/colors-and-sizes.css), which has the same size.

import { useSyncExternalStore } from 'react'

const WIDE = 'screen and (width >= 64rem)'

function listen(onChange) {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function useIsWide() {
  return useSyncExternalStore(listen, () => window.matchMedia(WIDE).matches)
}
