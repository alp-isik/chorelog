// Holds who is logged in. The phone keeps only that there is a login, not the
// user: the user always comes fresh from GET /auth/me, because login and the
// household routes return a smaller user, or none. A login that ends without a
// tap on "Log out" leaves a notice for the login page.

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  apiRequest,
  clearLogin,
  getLogin,
  isTrialLogin,
  markLogin,
  setAuthHandlers,
} from '../api/request'
import { rememberLogin } from '../browser/phoneMemory'
import { lastAccess, lostAccessText, rememberAccess } from './lostAccess'
import { AuthContext } from './useAuth'

const LOGIN_ENDED = 'You were logged out. Log in again.'
const TRIAL_ENDED =
  'Your trial is over. Make an account to start your own household, or open a new trial.'
const NO_COOKIES =
  'Your browser did not keep the login. Allow cookies for ChoreLog, then log in again.'
const PASSWORD_UNSURE =
  'You were logged out. Your new password may be saved already: try it first, then the old one.'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 'loading' while the user is read, 'error' when the API could not answer.
  const [status, setStatus] = useState(getLogin() ? 'loading' : 'ready')
  const [notice, setNotice] = useState(null)
  // The person ended a trial to make an account.
  const [leftTrial, setLeftTrial] = useState(false)
  const loggedIn = useRef(status === 'loading')
  // What someone else took away (lostAccess.js), in words, until the person has read it.
  const [lostAccess, setLostAccess] = useState(null)
  // The { id, role, group } that the app showed last, or null before the first user.
  const access = useRef(null)
  // The API refused a change since the user was read last.
  const changeRefused = useRef(false)
  // The person leaves the household: then nobody took it away.
  const leaving = useRef(false)
  // The answer to a password change got lost, so nobody knows which password works.
  const passwordUnsure = useRef(false)
  // Someone just logged in, and nothing worked with that login yet.
  const untried = useRef(false)
  // The login is one of a trial. Kept here too: another tab can take the mark away.
  const isTrial = useRef(isTrialLogin())

  const showUser = useCallback((freshUser) => {
    // Another tab can log in as someone else.
    const isSamePerson = access.current?.id === freshUser.id
    const before = isSamePerson ? access.current : lastAccess(freshUser.id)
    const text = leaving.current ? null : lostAccessText(before, freshUser, changeRefused.current)
    const isNewHousehold = freshUser.group !== null && before?.group?.id !== freshUser.group.id
    if (text || isNewHousehold) {
      setLostAccess(text)
    }
    access.current = { id: freshUser.id, role: freshUser.role, group: freshUser.group }
    changeRefused.current = false
    leaving.current = false
    rememberAccess(freshUser)
    // After a trial, the phone still opens on "Make an account".
    if (!freshUser.group?.trialEndsAt) {
      rememberLogin()
    }
    setUser(freshUser)
  }, [])

  // The API ended the login: now the app forgets it too.
  const endSession = useCallback(() => {
    loggedIn.current = false
    access.current = null
    setLostAccess(null)
    clearLogin()
    setUser(null)
    setStatus('ready')
  }, [])

  // The login is no longer good: it is too old, the account is gone, or
  // another tab or phone logged out. A wrong password at login comes here too,
  // with nobody logged in.
  const endLogin = useCallback(() => {
    if (!loggedIn.current) {
      return
    }
    endSession()
    if (untried.current) {
      setNotice(NO_COOKIES)
    } else if (isTrial.current) {
      setNotice(TRIAL_ENDED)
    } else {
      setNotice(passwordUnsure.current ? PASSWORD_UNSURE : LOGIN_ENDED)
    }
  }, [endSession])

  // Reads the user behind the login. The status is 'loading' before
  // this runs: set at the start, or by startSession.
  const loadUser = useCallback(async () => {
    try {
      const data = await apiRequest('/auth/me')
      untried.current = false
      showUser(data.user)
      setStatus('ready')
    } catch (error) {
      // 401: the login is bad or old. 404: the account is gone.
      if (error.status === 401 || error.status === 404) {
        endLogin()
        return
      }
      setStatus('error')
    }
  }, [endLogin, showUser])

  async function startSession(kind = { isTrial: false }) {
    markLogin(kind)
    isTrial.current = kind.isTrial
    loggedIn.current = true
    untried.current = true
    passwordUnsure.current = false
    setNotice(null)
    setLeftTrial(false)
    setStatus('loading')
    await loadUser()
  }

  function retry() {
    setStatus('loading')
    loadUser()
  }

  // Reads the user again without the loading screen, after a 403 or when
  // the tab comes back into view. Returns the user, or undefined when the
  // read failed: then what is on screen stays.
  // An answer that comes after a log out, or a log in as someone else, is
  // thrown away: the login it was asked with is gone.
  const refreshUser = useCallback(async () => {
    const login = getLogin()
    if (!login) {
      endLogin()
      return
    }
    try {
      const data = await apiRequest('/auth/me')
      if (getLogin() !== login) {
        return
      }
      showUser(data.user)
      return data.user
    } catch (error) {
      if (getLogin() !== login) {
        return
      }
      if (error.status === 404) {
        endLogin()
      }
    }
  }, [endLogin, showUser])

  const handleForbidden = useCallback(
    ({ isChange }) => {
      changeRefused.current ||= isChange
      refreshUser()
    },
    [refreshUser],
  )

  useEffect(() => {
    if (getLogin()) {
      // loadUser sets state only after the API answers, not in this render.
      // oxlint-disable-next-line react/set-state-in-effect
      loadUser()
    }
  }, [loadUser])

  useEffect(() => {
    setAuthHandlers({ onUnauthorized: endLogin, onForbidden: handleForbidden })
  }, [endLogin, handleForbidden])

  // Another tab changed what is stored. A new login there is fine: the user is read again when this
  // tab comes back into view.
  useEffect(() => {
    function handleStorage() {
      if (!getLogin()) {
        endLogin()
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [endLogin])

  // Phones keep a tab open for days, while someone else changes the household.
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        refreshUser()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [refreshUser])

  async function login(email, password) {
    await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    await startSession()
  }

  async function register(username, email, password) {
    await apiRequest('/auth/register', {
      method: 'POST',
      body: { username, email, password },
    })
    await startSession()
  }

  // A household with invented people. Its days start in the time zone of the phone.
  async function startTrial() {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    await apiRequest('/auth/trial', { method: 'POST', body: { timeZone } })
    await startSession({ isTrial: true })
  }

  // Only the API can take the cookie away. When it does not answer, this throws, and the
  // person stays logged in: a login page over a login that still works would be a lie.
  async function logout() {
    await apiRequest('/auth/logout', { method: 'POST' })
    setLeftTrial(isTrial.current)
    endSession()
  }

  // The server logs out every other phone. This one gets a new login.
  async function changePassword(currentPassword, newPassword) {
    try {
      await apiRequest('/auth/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      })
      markLogin()
      passwordUnsure.current = false
    } catch (error) {
      if (error.status === 0 || error.status >= 500) {
        passwordUnsure.current = true
      }
      throw error
    }
  }

  // With the link of a mail. The API logs out every phone, and this one gets a new login. It does not
  // wait for the user, so the caller can leave the page of the link behind the loading screen.
  async function resetPassword(token, newPassword) {
    await apiRequest('/auth/reset-password', { method: 'POST', body: { token, newPassword } })
    startSession()
  }

  // After it, the user has no household, and the guards open the start page. deletesHousehold: the
  // last one has read that it is deleted.
  async function leaveHousehold(deletesHousehold) {
    leaving.current = true
    await apiRequest('/group/leave', { method: 'POST', body: { deletesHousehold } })
    await refreshUser()
  }

  const value = {
    user,
    status,
    notice,
    leftTrial,
    lostAccess,
    closeLostAccess: () => setLostAccess(null),
    login,
    register,
    startTrial,
    logout,
    endSession,
    retry,
    refreshUser,
    changePassword,
    resetPassword,
    leaveHousehold,
  }
  return <AuthContext value={value}>{children}</AuthContext>
}
