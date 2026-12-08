// The first page after login. For now it only shows who you are and your
// household. The task list comes here later.

import { useAuth } from '../auth/useAuth'

export default function HomePage() {
  const { user, logout } = useAuth()

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-12">
      <header className="flex items-center justify-between">
        <p className="font-marker text-2xl font-bold">ChoreSync</p>
        <button type="button" onClick={logout} className="text-link">
          Log out
        </button>
      </header>

      <h1 className="mt-10 font-marker text-4xl font-bold">Hi, {user.username}</h1>
      {user.group ? (
        <p className="mt-3 text-lg">You are in {user.group.name}.</p>
      ) : (
        <p className="mt-3 text-lg text-muted">
          You are not in a household yet. Creating or joining one comes in the next version.
        </p>
      )}
    </main>
  )
}
