// The first page in a household. For now it only shows who you are and
// your household. The task list comes here later.

import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'

export default function HomePage() {
  const { user } = useAuth()

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-12">
      <AppHeader />
      <h1 className="mt-10 font-marker text-4xl font-bold">Hi, {user.username}</h1>
      <p className="mt-3 text-lg">You are in {user.group.name}.</p>
    </main>
  )
}
