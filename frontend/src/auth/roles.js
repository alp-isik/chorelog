// Owners and admins manage the household. The API checks this too;
// the frontend only uses it to show or hide buttons.
export function isAdmin(user) {
  if (user.role === 'owner' || user.role === 'admin') {
    return true
  }
  return false
}

// An owner with others in the household must hand it over before they
// leave or delete their account. The last one out may go.
export function mustHandOver(user, group) {
  if (user.role === 'owner' && group.members.length > 1) {
    return true
  }
  return false
}

export const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', member: 'Member' }
