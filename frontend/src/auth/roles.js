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
  if (user.role === 'owner' && !isLastOne(members)) {
    return true
  }
  return false
}

// "Kim or Sam": who a member can ask, never themselves. members: the people in the household, or
// undefined when they did not load.
export function adminNames(me, members = []) {
  const admins = members.filter((member) => isAdmin(member) && member.id !== me.id)
  const names = admins.map((member) => member.username)
  if (names.length === 0) {
    return 'an admin'
  }
  return new Intl.ListFormat('en', { type: 'disjunction' }).format(names)
}

// The last one in the household takes it along: it is deleted when they leave or delete their
// account. False while the members load.
export function isLastOne(members) {
  return members?.length === 1
}

// What goes with the last one, for the question before it.
export function deletedText(householdName) {
  return `You are the last one here, so ${householdName} is deleted for good, with all its chores, logs and notes. Nobody can bring it back.`
}

export const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', member: 'Member' }
