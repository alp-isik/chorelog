import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Gives { user, status, notice, lostAccess, closeLostAccess, login, register,
// startTrial, logout, endSession, retry, refreshUser, changePassword, leaveHousehold }.
// endSession: after a call that ended the login at the API already, such as a deleted account.
// notice: why the person is on the login page, or null. lostAccess: that they are not in the
// household or not an admin any more, in words, or null.
export function useAuth() {
  return useContext(AuthContext)
}
