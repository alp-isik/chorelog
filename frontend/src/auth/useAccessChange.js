// What changed for a person: they have no more place in the household (someone took it away, or they
// left) or no admin role, or they are an admin or the owner now. The app says it where they land.
// The phone remembers the household and the role, so a person who opens the app a day later reads it
// too.

import { useRef, useState } from 'react'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { isAdmin } from './roles'

const LAST_ACCESS = 'chorelog.lastAccess'

// "You are not in Flat 4B any more, so that was not saved.", or null when nothing was taken
// away. before: { role, household }, or undefined for a person who is new on this phone.
function lostAccessText(before, user, changeRefused) {
  if (!before?.household) {
    return null
  }
  const end = changeRefused ? ', so that was not saved.' : '.'
  if (before.household.id !== user.household?.id) {
    return `You are not in ${before.household.name} any more${end}`
  }
  if (isAdmin(before) && !isAdmin(user)) {
    return `You are not an admin any more${end}`
  }
  return null
}

// "You are an admin now.", or null when the person has no higher role than before.
function newRoleText(before, user) {
  if (
    !before?.household ||
    before.household.id !== user.household?.id ||
    before.role === user.role
  ) {
    return null
  }
  if (user.role === 'owner') {
    return 'You are the owner now.'
  }
  if (user.role === 'admin' && before.role === 'member') {
    return 'You are an admin now.'
  }
  return null
}

// lostAccess: the words, or null. They stay until the person closes them (closeLostAccess) or
// is in a new household. newRole: good news, or null. It shows for a few seconds, and who shows it
// calls forgetNewRole. The other functions tell what happens to the login.
export function useAccessChange() {
  const [lostAccess, setLostAccess] = useState(null)
  const [newRole, setNewRole] = useState(null)
  // The user that this tab showed last.
  const lastUser = useRef(null)
  const changeRefused = useRef(false)
  const isLeaving = useRef(false)

  // Runs for each user that comes from the API.
  function compareAccess(user) {
    // Another tab can log in as someone else.
    const isSamePerson = lastUser.current?.id === user.id
    const before = isSamePerson ? lastUser.current : readFromPhone(LAST_ACCESS, user.id)
    const isNewHousehold = user.household !== null && before?.household?.id !== user.household.id
    let text = lostAccessText(before, user, changeRefused.current)
    if (isLeaving.current && before?.household && !user.household) {
      text = `You left ${before.household.name}.`
    }
    // They went to another household. "You joined ..." says it.
    if (isLeaving.current && isNewHousehold) {
      text = null
    }
    if (text || isNewHousehold) {
      setLostAccess(text)
      // A role in a household they are not in any more, that nobody showed yet.
      setNewRole(null)
    }
    const roleText = newRoleText(before, user)
    if (roleText) {
      setLostAccess(null)
      setNewRole(roleText)
    }
    lastUser.current = user
    changeRefused.current = false
    isLeaving.current = false
    keepOnPhone(LAST_ACCESS, user.id, { role: user.role, household: user.household })
  }

  // The API refused a change: the next words say that it was not saved.
  function noteRefusedChange() {
    changeRefused.current = true
  }

  // The person leaves the household by their own tap.
  function noteLeaving() {
    isLeaving.current = true
  }

  function forgetAccess() {
    lastUser.current = null
    setLostAccess(null)
    setNewRole(null)
  }

  return {
    lostAccess,
    closeLostAccess: () => setLostAccess(null),
    newRole,
    forgetNewRole: () => setNewRole(null),
    compareAccess,
    noteRefusedChange,
    noteLeaving,
    forgetAccess,
  }
}
