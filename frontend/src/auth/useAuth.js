import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Gives { user, status, notice, login, register, logout, retry, refreshUser }.
// notice: why the person is on the login page, or null.
export function useAuth() {
  return useContext(AuthContext)
}
