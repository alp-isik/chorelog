// How the app shows a person whose account is deleted, or who is not in the household any
// more. Their logs stay, so the lists still have them.

// The delete of an account stores it in place of the real name.
const DELETED_MEMBER = 'Deleted member'

// Checks isActive, as the row of an account that was deleted long ago still has the real name.
function shownName(user) {
  return user.isActive ? user.username : DELETED_MEMBER
}

// { id, username, isMember, color } of someone who logged in the household. color is null
// for someone who left: it is free again, or has a new owner.
function shownPerson(user, householdId) {
  const isMember = user.isActive && user.householdId === householdId
  return {
    id: user.id,
    username: shownName(user),
    isMember,
    color: isMember ? user.color : null,
  }
}

module.exports = { DELETED_MEMBER, shownName, shownPerson }
