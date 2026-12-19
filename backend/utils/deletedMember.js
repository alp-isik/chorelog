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

module.exports = { DELETED_MEMBER, shownName }
