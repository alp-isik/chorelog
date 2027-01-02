// Admin, on top of the list in edit mode on Chores, in a home without rooms: the way to add them. With
// rooms, each one has a pencil in the list (HomeEditor).

import { useNavigate } from 'react-router'
import ChoiceCard from '../components/ChoiceCard'
import { useHome } from '../rooms/useHome'

export default function RoomsWay() {
  const navigate = useNavigate()
  const home = useHome()

  // The way back opens edit mode again (useEditMode).
  function openRooms() {
    navigate('/', { replace: true, state: { editing: true } })
    navigate('/people/settings/rooms', { state: { back: '/' } })
  }

  // Not while the rooms load, as the words would change.
  if (home.isLoading) {
    return null
  }
  return (
    <ChoiceCard
      label="Add your rooms"
      text="Then a chore can be for one room."
      onOpen={openRooms}
    />
  )
}
