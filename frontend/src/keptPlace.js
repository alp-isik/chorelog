// What a page looked like when the person left it: the scroll, the search, an
// open list. After Back it is the same again. Each visit has its own (the
// location key), so a tap on a tab starts the page fresh.

import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router'

const places = new Map()

function placeOf(key) {
  if (!places.has(key)) {
    places.set(key, {})
  }
  return places.get(key)
}

// Like useState, but the value is there again after Back. name: one per page.
export function useKeptState(name, start) {
  const { key } = useLocation()
  const [value, setValue] = useState(() => placeOf(key)[name] ?? start)

  // A pick in the address gives the page a new key: the value moves along.
  useEffect(() => {
    placeOf(key)[name] = value
  }, [key, name, value])

  return [value, setValue]
}

// ready: the page has its data, so it is as long as it was.
export function useKeptScroll(ready) {
  const { key } = useLocation()

  // A layout effect: it stops before the next page can move the scroll.
  useLayoutEffect(() => {
    if (!ready) {
      return
    }
    const place = placeOf(key)
    place.scrollY ??= window.scrollY
    window.scrollTo(0, place.scrollY)

    function handleScroll() {
      place.scrollY = window.scrollY
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [key, ready])
}

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetPlaces() {
  places.clear()
}
