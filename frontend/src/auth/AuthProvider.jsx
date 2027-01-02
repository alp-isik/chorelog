// Holds who is logged in, and has every action that changes it. The phone keeps only that there
// is a login (loginMark.js). The user always comes from GET /auth/me, because login and the
// household routes return a smaller user, or none.

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { forgetAnswers } from '../api/lastAnswers'
import { apiRequest, isNoAnswer, isTooMany, setAuthHandlers } from '../api/request'
import { rememberLogin } from '../browser/phoneMemory'
import { clearLogin, getLogin, isTrialLogin, markLogin } from './loginMark'
import { useAccessChange } from './useAccessChange'
import { AuthContext } from './useAuth'

// Why a login ended without a tap on "Log out", for the login page.
const LOGIN_ENDED = 'You were logged out. Log in again.'
const TRIAL_ENDED =
  'Your trial is over. Make an account to start your own household, or try the app again.'
const NO_COOKIES =
  'Your browser did not keep the login. Allow cookies for ChoreLog, then log in again.'
const PASSWORD_UNSURE =
  'You were logged out. Your new password may be saved already: try it first, then the old one.'
const ACCOUNT_UNSURE =
  'Your account may be made already: try to log in with its email and password.'

function usualEndNotice() {
  return isTrialLogin() ? TRIAL_ENDED : LOGIN_ENDED
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 'loading' while the user is read, 'error' when the API could not answer, 'tooMany' when it got
  // too many requests from this address.
  const [status, setStatus] = useState(getLogin() ? 'loading' : 'ready')
  const [notice, setNotice] = useState(null)
  // The person ended a trial and kept nothing.
  const [leftTrial, setLeftTrial] = useState(false)
  // They tapped "Join household". The first page of the household says it (HouseholdLayout).
  const [justJoined, setJustJoined] = useState(false)
  const access = useAccessChange()
  // Kept next to the mark on the phone, which another tab can take away.
  const isLoggedIn = useRef(status === 'loading')
  // The notice to show when this login ends by itself.
  const endNotice = useRef(usualEndNotice())
  // The reads of the user are numbered: a new page can start one while another still runs.
  const startedReads = useRef(0)
  const shownRead = useRef(0)

  // ---- Reading the user ----

  // Returns the user, or undefined when the read failed: then what is on screen stays.
  async function readUser() {
    const login = getLogin()
    if (!login) {
      endLogin()
      return
    }

    startedReads.current += 1
    const read = startedReads.current
    const noticeAtStart = endNotice.current
    let freshUser = null
    let error = null
    try {
      const data = await apiRequest('/auth/me')
      freshUser = data.user
    } catch (readError) {
      error = readError
    }

    // A log out or another login came first, so this answer is about an old login.
    if (getLogin() !== login) {
      return readUser()
    }
    if (freshUser) {
      // A read that started later can answer first. Then this user is older than the one on screen.
      if (read > shownRead.current) {
        shownRead.current = read
        // The login works, so what the notice was unsure about did not happen: the cookie is there,
        // and no password was changed. Not when the notice came while this read ran.
        if (endNotice.current === noticeAtStart) {
          endNotice.current = usualEndNotice()
        }
        showUser(freshUser)
      }
      return freshUser
    }
    // The account is gone. A 401 ended the login already (request.js).
    if (error.status === 404) {
      endLogin()
      return
    }
    const failure = isTooMany(error) ? 'tooMany' : 'error'
    setStatus((current) => (current === 'loading' ? failure : current))
  }

  function showUser(freshUser) {
    access.compareAccess(freshUser)
    // After a trial, the phone still opens on "Make an account".
    if (!freshUser.household?.trialEndsAt) {
      rememberLogin()
    }
    // Also for a new login of another tab.
    isLoggedIn.current = true
    setNotice(null)
    setUser(freshUser)
    setStatus('ready')
  }

  function retry() {
    setStatus('loading')
    readUser()
  }

  // ---- The start and the end of a login ----

  // After an answer of the API that has a new login cookie.
  async function startSession(kind) {
    markLogin(kind)
    isLoggedIn.current = true
    endNotice.current = NO_COOKIES
    setLeftTrial(false)
    setStatus('loading')
    await readUser()
  }

  // The API ended the login: now the app forgets it too. reason: for the login page, when the
  // person must read one.
  function endSession(reason = null) {
    isLoggedIn.current = false
    access.forgetAccess()
    forgetAnswers()
    clearLogin()
    setJustJoined(false)
    setUser(null)
    setNotice(reason)
    setStatus('ready')
  }

  // The login ended by itself: it is too old, the account is gone, or another tab or phone
  // logged out.
  function endLogin() {
    if (!isLoggedIn.current) {
      return
    }
    endSession(endNotice.current)
  }

  // ---- What happens outside this tab's own taps ----

  const handleStart = useEffectEvent(readUser)
  const handleUnauthorized = useEffectEvent(endLogin)
  const handleForbidden = useEffectEvent(({ isChange }) => {
    if (isChange) {
      access.noteRefusedChange()
    }
    readUser()
  })
  // Another tab changed what is stored. A new login there is fine: the user is read again when
  // this tab comes back into view.
  const handleStorage = useEffectEvent(() => {
    if (!getLogin()) {
      endLogin()
    }
  })
  // Phones keep a tab open for days, while someone else changes the household.
  const handleVisibilityChange = useEffectEvent(() => {
    if (document.visibilityState === 'visible') {
      readUser()
    }
  })

  useEffect(() => {
    setAuthHandlers({ onUnauthorized: handleUnauthorized, onForbidden: handleForbidden })
    handleStart()
    window.addEventListener('storage', handleStorage)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('storage', handleStorage)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  // ---- The actions of the person ----

  async function login(email, password) {
    await apiRequest('/auth/login', { method: 'POST', body: { email, password } })
    await startSession()
  }

  async function register(username, email, password) {
    await apiRequest('/auth/register', { method: 'POST', body: { username, email, password } })
    await startSession()
  }

  // A household with invented people. Its days start in the time zone of the phone.
  async function startTrial() {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    await apiRequest('/auth/trial', { method: 'POST', body: { timeZone } })
    await startSession({ isTrial: true })
  }

  // The person in a trial makes an account and keeps the household. The API stops the login of the
  // trial, and this phone gets a new one. No startSession: the page stays, with its message.
  async function keepTrial({ username, email, password }) {
    try {
      await apiRequest('/auth/keep-trial', {
        method: 'POST',
        body: { username: username.trim(), email: email.trim(), password },
      })
    } catch (error) {
      // It may be saved: then the old login is over, and the next request ends it here too.
      if (isNoAnswer(error)) {
        endNotice.current = ACCOUNT_UNSURE
      }
      throw error
    }
    markLogin()
    endNotice.current = LOGIN_ENDED
    await readUser()
  }

  // Only the API can take the cookie away. When it does not answer, this throws, and the
  // person stays logged in: a login page over a login that still works would be a lie.
  async function logout() {
    const wasTrial = isTrialLogin()
    await apiRequest('/auth/logout', { method: 'POST' })
    setLeftTrial(wasTrial)
    endSession()
  }

  // The API logs out every other phone. This one gets a new login.
  async function changePassword(currentPassword, newPassword) {
    try {
      await apiRequest('/auth/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      })
    } catch (error) {
      if (isNoAnswer(error)) {
        endNotice.current = PASSWORD_UNSURE
      }
      throw error
    }
    markLogin()
    endNotice.current = LOGIN_ENDED
  }

  // With the link of a mail. The API logs out every phone, and this one gets a new login. It does
  // not wait for the user, so the caller can leave the page of the link behind the loading screen.
  async function resetPassword(token, newPassword) {
    await apiRequest('/auth/reset-password', { method: 'POST', body: { token, newPassword } })
    startSession()
  }

  // After it, the user is in the household, and the guards open Chores.
  async function joinHousehold(inviteCode) {
    setJustJoined(true)
    try {
      await apiRequest('/household/join', { method: 'POST', body: { inviteCode } })
    } catch (error) {
      if (error.status === 400) {
        // In a household already: the answer of the first try got lost.
        await readUser()
      } else {
        setJustJoined(false)
      }
      throw error
    }
    await readUser()
  }

  // After it, the user has no household, and the guards open the start page. deletesHousehold: the
  // last one has read that it is deleted.
  async function leaveHousehold(deletesHousehold) {
    access.noteLeaving()
    await apiRequest('/household/leave', { method: 'POST', body: { deletesHousehold } })
    await readUser()
  }

  // Out of the household they are in and into another one, in one request. The caller opens Chores
  // after it. The user is read again also after an error: the change may be done, with only its
  // answer lost.
  async function switchHousehold(inviteCode, deletesHousehold) {
    const oldId = user.householdId
    access.noteLeaving()
    let refusal = null
    try {
      await apiRequest('/household/join', {
        method: 'POST',
        body: { inviteCode, leavesHousehold: true, deletesHousehold },
      })
    } catch (error) {
      refusal = error
    }
    const freshUser = await readUser()
    if (freshUser?.householdId && freshUser.householdId !== oldId) {
      setJustJoined(true)
      return
    }
    throw refusal ?? new Error('Your new household did not load. Try again.')
  }

  const forgetJoined = useCallback(() => setJustJoined(false), [])

  const value = {
    user,
    status,
    notice,
    leftTrial,
    justJoined,
    forgetJoined,
    lostAccess: access.lostAccess,
    closeLostAccess: access.closeLostAccess,
    newRole: access.newRole,
    forgetNewRole: access.forgetNewRole,
    login,
    register,
    startTrial,
    keepTrial,
    logout,
    endSession,
    retry,
    refreshUser: readUser,
    changePassword,
    resetPassword,
    joinHousehold,
    leaveHousehold,
    switchHousehold,
  }
  return <AuthContext value={value}>{children}</AuthContext>
}
