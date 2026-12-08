import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Gives { user, status, login, register, logout, retry, refreshUser }.
export function useAuth() {
  return useContext(AuthContext)
}
