// Owners and admins manage the household. The API checks this too;
// the frontend only uses it to show or hide buttons.
export function isAdmin(user) {
  if (user.role === 'owner' || user.role === 'admin') {
    return true
  }
  return false
}

// An owner with others in the household must hand it over before they
// leave or delete their account. The last one out may go. While the members load
// (undefined), an owner counts as one with others.
export function mustHandOver(user, members) {
  if (user.role === 'owner' && members?.length !== 1) {
    return true
  }
  return false
}

// "Kim or Sam": who a member can ask. members: the people in the household, or undefined
// when they did not load.
export function adminNames(members = []) {
  const names = members.filter(isAdmin).map((member) => member.username)
  if (names.length === 0) {
    return 'an admin'
  }
  return new Intl.ListFormat('en', { type: 'disjunction' }).format(names)
}

export const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', member: 'Member' }
