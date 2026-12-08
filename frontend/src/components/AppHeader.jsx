// The top bar of the pages after login: the name and "Log out".

import { useAuth } from '../auth/useAuth'

export default function AppHeader() {
  const { logout } = useAuth()

  return (
    <header className="flex items-center justify-between">
      <p className="font-marker text-2xl font-bold">ChoreSync</p>
      <button type="button" onClick={logout} className="text-link">
        Log out
      </button>
    </header>
  )
}
