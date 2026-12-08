// Owners and admins manage the household. The API checks this too;
// the frontend only uses it to show or hide buttons.
export function isAdmin(user) {
  if (user.role === 'owner' || user.role === 'admin') {
    return true
  }
  return false
}

export const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', member: 'Member' }
