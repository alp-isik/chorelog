// The frame of the login and register pages: the name, one line on what
// the app does, the chore chart, then the form.

import ChoreChart from './ChoreChart'
import ThemeToggle from './ThemeToggle'

export default function AuthLayout({ children }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-10 pb-12">
      <header>
        {/* The logo is in px: at a big text setting the one word would be
            wider than a phone screen. */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-marker text-[48px] font-bold tracking-tight">ChoreLog</p>
          <ThemeToggle />
        </div>
        <p className="mt-2 text-lg text-muted">
          Log the chores you do. The whole household sees the points.
        </p>
        <div className="mt-6">
          <ChoreChart />
        </div>
      </header>
      <section className="mt-10">{children}</section>
    </main>
  )
}
