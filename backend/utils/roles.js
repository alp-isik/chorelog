// The owner of a household is an admin too.
function isAdminRole(role) {
  if (role === 'owner' || role === 'admin') {
    return true
  }
  return false
}

// The same refusal text from the route middleware and from the services.
const ADMIN_ONLY = 'Admin access required.'
const OWNER_ONLY = 'Only the owner of the household can do this.'
// Also the answer for a person of another household: it does not tell that they exist.
const NOT_IN_HOUSEHOLD = 'That person is not in your household.'
// They left or were removed at this moment, or the household is gone.
const NOT_ANY_MORE = 'You are no longer in this household.'

module.exports = { isAdminRole, ADMIN_ONLY, OWNER_ONLY, NOT_IN_HOUSEHOLD, NOT_ANY_MORE }
