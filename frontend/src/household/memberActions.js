// What the user may do with another person in the household: the words and the API call of each
// action, and who may take which. The API checks the same rules.

import { apiRequest } from '../api/request'

// hint: the line under the label, before a tap. Each has a confirm step with its question. done and
// failed: what the app says after it.
export const ACTIONS = {
  makeAdmin: {
    label: 'Make admin',
    hint: 'Can also change the chores and invite people.',
    question: (name) =>
      `Make ${name} an admin? Admins add and change chores, invite people, and can remove members.`,
    done: (name) => `${name} is an admin now.`,
    failed: (name) => `Could not make ${name} an admin.`,
    request: (id) =>
      apiRequest(`/household/members/${id}/role`, { method: 'PATCH', body: { role: 'admin' } }),
  },
  makeMember: {
    label: 'Make member',
    hint: 'Can only log chores.',
    question: (name) => `Make ${name} a member? Members log chores, but can't change them.`,
    done: (name) => `${name} is a member now.`,
    failed: (name) => `Could not make ${name} a member.`,
    request: (id) =>
      apiRequest(`/household/members/${id}/role`, { method: 'PATCH', body: { role: 'member' } }),
  },
  makeOwner: {
    label: 'Make owner',
    hint: 'Takes your place. You become an admin.',
    question: (name) =>
      `Hand the household to ${name}? ${name} becomes the owner and you become an admin. Only ${name} can hand it back.`,
    done: (name) => `${name} is the owner now.`,
    failed: (name) => `Could not make ${name} the owner.`,
    request: (id) => apiRequest(`/household/members/${id}/make-owner`, { method: 'POST' }),
  },
  remove: {
    label: 'Remove',
    hint: 'Out of the household. Their logs stay.',
    danger: true,
    question: (name, showPoints) =>
      `Remove ${name} from the household? Their logs stay${showPoints ? ', but they leave the points list' : ''}. The old invite link stops working.`,
    done: (name) => `Removed ${name} from the household.`,
    failed: (name) => `Could not remove ${name}.`,
    request: (id) => apiRequest(`/household/members/${id}`, { method: 'DELETE' }),
  },
}

// What `me` may do with another person, as keys of ACTIONS. Only the owner changes roles. Admins
// remove members, not other admins.
export function actionsFor(me, member) {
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
