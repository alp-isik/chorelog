// One painted picture on a page, like the cat on Chores. The pictures are in src/assets/ (made by
// scripts/cut-art.js). The room for a picture is kept from the start, so the page does not jump when
// it loads. Until it has loaded, or if it fails, a soft block of the same size shows in its place.
// One that showed before is there at once, so the header does not blink from tab to tab.
// The pictures only decorate, so screen readers skip them.

import { useState } from 'react'
import sizes from '../assets/sizes.json'
import './page-art.css'

// Not the large logo: no page shows it, it is for scripts/make-icons.js.
const urls = import.meta.glob(['../assets/*/*.webp', '!../assets/logo/large.webp'], {
  eager: true,
  import: 'default',
  query: '?url',
})

// The names of the pictures that this page load has shown.
const shown = new Set()

// name: a picture in src/assets/, like 'pages/login-door'. lazy: load it only
// when it shows, for a picture that is hidden in one theme.
export default function PageArt({ name, className = '', lazy = false }) {
  const [wasShown] = useState(() => shown.has(name))
  const [state, setState] = useState(wasShown ? 'loaded' : 'loading')
  // The size on the page: the file has more pixels, for sharp screens.
  const { width, height } = sizes[name]

  function handleLoad() {
    shown.add(name)
    setState('loaded')
  }

  return (
    <span
      className={`page-art ${wasShown ? 'page-art-again' : ''} ${className}`}
      data-state={state}
      aria-hidden="true"
    >
      <img
        src={urls[`../assets/${name}.webp`]}
        width={width}
        height={height}
        alt=""
        loading={lazy ? 'lazy' : 'eager'}
        decoding={wasShown ? 'sync' : 'async'}
        onLoad={handleLoad}
        onError={() => setState('failed')}
      />
    </span>
  )
}
