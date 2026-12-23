// What the user may do with another person in the household: the words and the
// API call of each action, and who may take which. The API checks the same
// rules.

import { apiRequest } from '../api/request'

// Each has a confirm step with its question. done and failed: what the app says
// after it.
export const ACTIONS = {
  makeAdmin: {
    label: 'Make admin',
    question: (name) =>
      `Make ${name} an admin? Admins add and change chores, and can remove members.`,
    done: (name) => `${name} is an admin now.`,
    failed: (name) => `Could not make ${name} an admin.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'admin' } }),
  },
  makeMember: {
    label: 'Make member',
    question: (name) => `Make ${name} a member? Members log chores, but can't change them.`,
    done: (name) => `${name} is a member now.`,
    failed: (name) => `Could not make ${name} a member.`,
    request: (id) =>
      apiRequest(`/group/members/${id}/role`, { method: 'PATCH', body: { role: 'member' } }),
  },
  makeOwner: {
    label: 'Make owner',
    question: (name) =>
      `Hand the household to ${name}? ${name} becomes the owner and you become an admin. Only ${name} can hand it back.`,
    done: (name) => `${name} is the owner now.`,
    failed: (name) => `Could not make ${name} the owner.`,
    request: (id) => apiRequest(`/group/members/${id}/make-owner`, { method: 'POST' }),
  },
  remove: {
    label: 'Remove',
    danger: true,
    question: (name) =>
      `Remove ${name} from the household? Their logs stay, but they leave the points list. The old invite link stops working.`,
    done: (name) => `Removed ${name} from the household.`,
    failed: (name) => `Could not remove ${name}.`,
    request: (id) => apiRequest(`/group/members/${id}`, { method: 'DELETE' }),
  },
}

// Only the owner changes roles. Admins remove members, not other admins.
export function actionsFor(me, member) {
  if (member.id === me.id) {
    return []
  }
  if (me.role === 'owner' && member.role === 'member') {
    return ['makeAdmin', 'makeOwner', 'remove']
  }
  if (me.role === 'owner' && member.role === 'admin') {
    return ['makeMember', 'makeOwner', 'remove']
  }
  if (me.role === 'admin' && member.role === 'member') {
    return ['remove']
  }
  return []
}
