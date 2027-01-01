// The top bar of a page: the logo and the name (a link home), the picture of the page, if it has one,
// and the light/dark toggle. It has the same height on every page, so nothing in it moves from page to
// page. In a trial, its note stands under the bar (TrialNote).
// On a phone on its side, the heading of the page stands in the bar (low-phone.css).
//
// On a wide window, a page with a menu has none: the logo stands over the menu (HouseholdLayout), the
// toggle at the top right (Corner), and the picture beside the heading (HeadingArt). A page with no menu has only the
// toggle, in the corner of the window (board-page.css).

import { useContext } from 'react'
import { useIsWide } from '../browser/useIsWide'
import TrialNote from '../trial/TrialNote'
import AppName from './AppName'
import { SideContext } from './sidePlace'
import ThemeToggle from './ThemeToggle'

export default function AppHeader({ art = null }) {
  const isWide = useIsWide()
  const hasSide = useContext(SideContext) !== undefined

  if (isWide) {
    return (
      !hasSide && (
        <header className="app-header">
          <ThemeToggle />
        </header>
      )
    )
  }

  return (
    // z-20: in edit mode on Chores, the picture ends over the row under it.
    <header className="app-header @container relative z-20">
      <div className="flex min-h-[64px] flex-wrap items-center justify-between gap-2">
        <AppName />
        {/* A picture is 72 px high (page-art.css): it reaches 4 px over the bar and 4 px
          under it. On a small phone it is smaller, and with large text
          there it has no room. */}
        {art && (
          <div className="header-art grid h-[64px] min-w-0 @max-[260px]:hidden flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center">
            {art}
          </div>
        )}
        <ThemeToggle />
      </div>
      <TrialNote />
    </header>
  )
}
