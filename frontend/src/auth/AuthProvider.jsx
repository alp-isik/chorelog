// Holds who is logged in. Only the token is kept in localStorage, not the
// user: the user always comes fresh from GET /auth/me, because login and the
// household routes return a smaller user, or none.

import { useCallback, useEffect, useState } from 'react'
import { apiRequest, clearToken, getToken, saveToken, setAuthHandlers } from '../api'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // 'loading' while the user is read, 'error' when the API could not answer.
  const [status, setStatus] = useState(getToken() ? 'loading' : 'ready')

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    setStatus('ready')
  }, [])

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
        logout()
        return
      }
      setStatus('error')
    }
  }, [logout])

  async function startSession(token) {
    saveToken(token)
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
        logout()
      }
    }
  }, [logout])

  useEffect(() => {
    if (getToken()) {
      // loadUser sets state only after the API answers, not in this render.
      // oxlint-disable-next-line react/set-state-in-effect
      loadUser()
    }
  }, [loadUser])

  useEffect(() => {
    setAuthHandlers({ onUnauthorized: logout, onForbidden: refreshUser })
  }, [logout, refreshUser])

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

  const value = { user, status, login, register, logout, retry, refreshUser }
  return <AuthContext value={value}>{children}</AuthContext>
}
