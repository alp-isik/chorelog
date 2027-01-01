// The light/dark button at the top right of a wide window. HouseholdLayout puts it before the page. Only
// Chores draws it itself, after its search and its pencil: there it stands at the right of them, and the
// Tab key goes the same way.

import { useIsWide } from '../browser/useIsWide'
import ThemeToggle from './ThemeToggle'

export default function Corner() {
  return (
    useIsWide() && (
      <div className="corner">
        <ThemeToggle />
      </div>
    )
  )
}
