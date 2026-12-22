// Holds who is logged in. Only the token is kept in localStorage, not the
// user: the user always comes fresh from GET /auth/me, because login and the
// household routes return a smaller user, or none. A login that ends without a
// tap on "Log out" leaves a notice for the login page.

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest, clearToken, getToken, saveToken, setAuthHandlers } from '../api/request'
import { rememberLogin } from '../browser/phoneMemory'
import { AuthContext } from './useAuth'

const LOGIN_ENDED = 'You were logged out. Log in again.'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 'loading' while the user is read, 'error' when the API could not answer.
  const [status, setStatus] = useState(getToken() ? 'loading' : 'ready')
  const [notice, setNotice] = useState(null)
  const loggedIn = useRef(status === 'loading')

  const logout = useCallback(() => {
    loggedIn.current = false
    clearToken()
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
    logout()
    setNotice(LOGIN_ENDED)
  }, [logout])

  // Reads the user behind the stored token. The status is 'loading' before
  // this runs: set at the start, or by startSession.
  const loadUser = useCallback(async () => {
    try {
      const data = await apiRequest('/auth/me')
      setUser(data.user)
      setStatus('ready')
    } catch (error) {
      // 401: the token is bad or old. 404: the account is gone.
      if (error.status === 401 || error.status === 404) {
        endLogin()
        return
      }
      setStatus('error')
    }
  }, [endLogin])

  async function startSession(token) {
    saveToken(token)
    rememberLogin()
    loggedIn.current = true
    setNotice(null)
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
  // thrown away: the token it was asked with is gone.
  const refreshUser = useCallback(async () => {
    const token = getToken()
    if (!token) {
      endLogin()
      return
    }
    try {
      const data = await apiRequest('/auth/me')
      if (getToken() !== token) {
        return
      }
      setUser(data.user)
      return data.user
    } catch (error) {
      if (getToken() !== token) {
        return
      }
      if (error.status === 404) {
        endLogin()
      }
    }
  }, [endLogin])

  useEffect(() => {
    if (getToken()) {
      // A login from before the phone remembered that there was one.
      rememberLogin()
      // loadUser sets state only after the API answers, not in this render.
      // oxlint-disable-next-line react/set-state-in-effect
      loadUser()
    }
  }, [loadUser])

  useEffect(() => {
    setAuthHandlers({ onUnauthorized: endLogin, onForbidden: refreshUser })
  }, [endLogin, refreshUser])

  // Another tab changed what is stored. A new token comes right after the old
  // one is removed, so this looks at what is stored now.
  useEffect(() => {
    function handleStorage() {
      if (!getToken()) {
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
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    await startSession(data.token)
  }

  async function register(username, email, password) {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: { username, email, password },
    })
    await startSession(data.token)
  }

  const value = { user, status, notice, login, register, logout, retry, refreshUser }
  return <AuthContext value={value}>{children}</AuthContext>
}
