// The person picked on Stats and on How often: their id, or null for everyone.
// The pick is in the page's address (?person=2), so Back and a reload keep it.

import { useLocation, useSearchParams } from 'react-router'

// members: the people in the household, or undefined while they load. Someone
// who is not one of them has no button, so the page shows everyone.
// Returns [person, pickPerson].
export function usePerson(members) {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const asked = Number(params.get('person'))
  const isKnown = !members || members.some((member) => member.id === asked)
  const person = asked && isKnown ? asked : null

  function pickPerson(id) {
    const next = new URLSearchParams(params)
    if (id) {
      next.set('person', id)
    } else {
      next.delete('person')
    }
    setParams(next, { replace: true, state })
  }

  return [person, pickPerson]
}

// '?person=2', or '' for everyone: the end of the way to the other page.
export function personSearch(person) {
  return person ? `?person=${person}` : ''
}
