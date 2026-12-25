import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Gives { user, status, notice, leftTrial, lostAccess, closeLostAccess, login, register,
// startTrial, logout, endSession, retry, refreshUser, changePassword, resetPassword, leaveHousehold }.
// endSession: after a call that ended the login at the API already, such as a deleted account.
// notice: why the person is on the login page, or null.
// leftTrial: they ended a trial, to make an account.
// lostAccess: that they are not in the household or not an admin any more, in words, or null.
export function useAuth() {
  return useContext(AuthContext)
}
