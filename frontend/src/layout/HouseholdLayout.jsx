// Around every page in a household: the tab bar at the bottom, and the message at the top
// (messages.js), which stays when the person goes to another page. The pages keep room at the bottom
// (page-with-tabs), so the bar never hides their last line. On a wide window, the bar is the menu at
// the side, under the logo, and before the page, also for the Tab key. In a trial, its note stands under
// the menu, and then the part that a page puts there (Side.jsx). The light/dark toggle is in the corner.

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { FRESH_MS } from '../api/lastAnswers'
import { SETTLE_MS } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { useIsWide } from '../browser/useIsWide'
import { MessageContext } from '../messages/messages'
import Toast from '../messages/Toast'
import { useStatusText } from '../messages/useStatusText'
import { HomeContext, useLoadedHome } from '../rooms/useHome'
import TrialNote from '../trial/TrialNote'
import AppName from './AppName'
import BottomNav from './BottomNav'
import Corner from './Corner'
import { SideContext } from './sidePlace'

export default function HouseholdLayout() {
  const isWide = useIsWide()
  const { text, showBriefly } = useStatusText()
  const { pathname } = useLocation()
  const {
    user,
    refreshUser,
    justJoined,
    forgetJoined,
    newRole,
    forgetNewRole,
    lostAccess,
    closeLostAccess,
  } = useAuth()
  const [problem, setProblem] = useState(null)
  const messages = useMemo(() => {
    const dropProblem = (start) => setProblem((now) => (now?.startsWith(start) ? null : now))
    return { showBriefly, showProblem: setProblem, dropProblem }
  }, [showBriefly])
  const [sidePlace, setSidePlace] = useState(null)
  const { name } = user.household
  const home = useLoadedHome()

  useEffect(() => {
    if (justJoined) {
      showBriefly(`You joined ${name}.`)
      forgetJoined()
    }
  }, [justJoined, forgetJoined, name, showBriefly])

  useEffect(() => {
    if (newRole) {
      showBriefly(newRole)
      forgetNewRole()
    }
  }, [newRole, forgetNewRole, showBriefly])

  // Someone else can change this person's role while the app is open: each page they stay on
  // loads the user again, like the data of the page (useFetch.js). The rooms too: an admin can
  // change them on another phone.
  const shownPath = useRef(pathname)
  const readAt = useRef(0)
  const handleNewPage = useEffectEvent(() => {
    shownPath.current = pathname
    if (Date.now() - readAt.current >= FRESH_MS) {
      readAt.current = Date.now()
      refreshUser()
      home.reload()
    }
  })
  useEffect(() => {
    if (shownPath.current === pathname) {
      return
    }
    const timer = setTimeout(() => handleNewPage(), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [pathname])

  return (
    <MessageContext value={messages}>
      <div className="household">
        {isWide && (
          <div className="side">
            <div className="side-top">
              <AppName />
            </div>
            <BottomNav />
            <TrialNote />
            <div ref={setSidePlace} className="side-place-of-page" />
          </div>
        )}
        {pathname !== '/' && <Corner />}
        <SideContext value={sidePlace}>
          <HomeContext value={home}>
            <Outlet />
          </HomeContext>
        </SideContext>
        {!isWide && <BottomNav />}
      </div>
      {/* Not an admin any more: that explains the problem of a save, so it comes first. */}
      <Toast
        text={text}
        problem={lostAccess ?? problem}
        onCloseProblem={lostAccess ? closeLostAccess : () => setProblem(null)}
      />
    </MessageContext>
  )
}
