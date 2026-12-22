// How the app shows a person whose account is deleted, or who is not in the household any
// more. Their logs stay, so the lists still have them.

// The name of a deleted account. The delete stores it in place of the real
// name, and the logs of the account show it.
const DELETED_MEMBER = 'Deleted member'

// The name that the app shows for a user: { username, isActive }. An account
// deleted before the delete replaced the name still has the real one in its
// row, so this checks isActive. Someone who only left the household keeps
// their name.
function shownName(user) {
  return user.isActive ? user.username : DELETED_MEMBER
}

// { id, username, isMember, color } of someone who logged in the household. color is null
// for someone who left: it is free again, or has a new owner.
function shownPerson(user, groupId) {
  const isMember = user.isActive && user.groupId === groupId
  return {
    id: user.id,
    username: shownName(user),
    isMember,
    color: isMember ? user.color : null,
  }
}

module.exports = { DELETED_MEMBER, shownName, shownPerson }
