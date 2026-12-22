// The frame of the login and register pages: the name, one line on what
// the app does, what the page has under it (underLine), the chore chart with
// the page's picture by it, then the form. Someone who came by a join link sees the invite in place of the
// chart: whose household it is, and what happens next.

import { useLocation } from 'react-router'
import { codeInSearch } from '../invite/joinLink'
import { useInvite } from '../invite/useInvite'
import ThemeToggle from '../layout/ThemeToggle'
import ChoreChart from './ChoreChart'

export default function AuthLayout({ art, underLine, children }) {
  const code = codeInSearch(useLocation().search)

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
        {underLine}
        {code ? (
          <InviteNote code={code} />
        ) : (
          <div className="mt-6">
            <ChoreChart />
            <div className="-mt-3 ml-auto w-44 max-w-full">{art}</div>
          </div>
        )}
      </header>
      <section className={code ? 'mt-8' : 'mt-10'}>{children}</section>
    </main>
  )
}

// The room for the name is there from the start, so the form below does not
// jump when the name comes.
function InviteNote({ code }) {
  const { name, stopped } = useInvite(code)

  let title = 'You have an invite to a household'
  let text = 'Make an account or log in, then join with one tap.'
  if (name) {
    title = `You are invited to ${name}`
  }
  if (stopped) {
    title = 'This invite has stopped working'
    text = 'Ask for a new one. You can make your account now.'
  }

  return (
    <div className="mt-6">
      <p className="flex min-h-24 -rotate-1 items-center rounded-sm bg-sticky px-5 py-4 font-marker text-2xl leading-tight font-bold text-on-sticky">
        <span className="min-w-0 text-balance break-words">{title}</span>
      </p>
      <p className="mt-4 text-lg font-bold">{text}</p>
    </div>
  )
}
