import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Gives { user, status, notice, leftTrial, justJoined, forgetJoined, lostAccess, closeLostAccess,
// newRole, forgetNewRole, login, register, startTrial, keepTrial, logout, endSession, retry,
// refreshUser, changePassword, resetPassword, joinHousehold, leaveHousehold, switchHousehold }.
// endSession: after a call that ended the login at the API already, such as a deleted account.
// notice: why the person is on the login page, or null.
// leftTrial: they ended a trial, and kept nothing.
// justJoined: they joined a household, and no page said it yet (forgetJoined).
// lostAccess: that they are not in the household or not an admin any more, in words, or null.
// newRole: that they are an admin or the owner now, in words, or null.
export function useAuth() {
  return useContext(AuthContext)
}
