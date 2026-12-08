// The owner of a household is an admin too.
function isAdminRole(role) {
  if (role === "owner" || role === "admin") {
    return true;
  }
  return false;
}

// The same refusal text from the route middleware and from the services.
const ADMIN_ONLY = "Admin access required.";
const OWNER_ONLY = "Only the owner of the household can do this.";

module.exports = { isAdminRole, ADMIN_ONLY, OWNER_ONLY };
