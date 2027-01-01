// The frame of the login and register pages: the name of the app, the heading with a painted
// picture beside it, the form, and under it the way to the other page and to a trial. Someone who
// came by a join link sees the invite in place of the picture: whose household it is, and what
// happens next. It is low, so the trial shows without a scroll.
//
// On a wide window the name, the tagline and the picture stand on the board beside it (BoardPage).

import { useId } from 'react'
import { useLocation } from 'react-router'
import { useIsWide } from '../browser/useIsWide'
import PageLink from '../components/PageLink'
import QuestionLine from '../components/QuestionLine'
import InviteNote from '../invite/InviteNote'
import { codeInSearch, keepCode } from '../invite/joinLink'
import { useInvite } from '../invite/useInvite'
import AppHeader from '../layout/AppHeader'
import BoardPage from '../layout/BoardPage'
import ThemeToggle from '../layout/ThemeToggle'
import TryIt from '../trial/TryIt'

// heading: the ref for the h1 (usePageTitle). notice: a line that is read with the heading. It takes
// the place of the tagline: nobody is greeted with "Your account is deleted.". art: beside the heading,
// and boardArt: its name, for the large one on a wide window.
// otherPage: { question, label, path } of the line under the form, like "New here? Make an account".
// last: what stands under all of it.
export default function AuthLayout({
  heading,
  title,
  tagline,
  notice,
  art,
  boardArt,
  otherPage,
  last,
  children,
}) {
  const { search } = useLocation()
  const code = codeInSearch(search)
  const noticeId = useId()
  const isWide = useIsWide()
  const greeting = notice ? null : tagline

  return (
    <BoardPage
      art={boardArt}
      tagline={greeting}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-4 pb-12"
    >
      {isWide && <AppHeader />}
      <header>
        {/* The logo is in px: at a big text setting the one word would be
            wider than a phone screen. */}
        {!isWide && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
            <p className="font-marker text-[40px]/[44px] font-bold tracking-tight">ChoreLog</p>
            <ThemeToggle />
          </div>
        )}
        {!isWide && greeting && <p className="mt-1 text-lg/6 text-muted">{greeting}</p>}
        {code && <Invite code={code} />}
      </header>
      <section className={`@container ${isWide && !code ? '' : code ? 'mt-6' : 'mt-2'}`}>
        {/* The picture stands on the line of the words. It gets smaller where they need the room. */}
        <div className="flex items-baseline-last justify-between gap-2">
          {/* The focus goes to the h1, so a screen reader reads the notice with it. */}
          <h1
            ref={heading}
            tabIndex={-1}
            aria-describedby={notice ? noticeId : undefined}
            className="max-w-full flex-1 font-marker text-[min(1.75rem,7vw)] leading-[1.11] wide:text-4xl font-bold break-words"
          >
            {title}
          </h1>
          {!code && !isWide && art}
        </div>
        {notice && (
          <p id={noticeId} className="mt-2 text-lg font-bold">
            {notice}
          </p>
        )}
        {children}
        <div className="mt-3">
          <QuestionLine question={otherPage.question}>
            <PageLink to={keepCode(otherPage.path, search)}>{otherPage.label}</PageLink>
          </QuestionLine>
          {/* Not for someone with an invite: they came to join a real household. */}
          {!code && <TryIt />}
        </div>
        {last}
      </section>
    </BoardPage>
  )
}

function Invite({ code }) {
  const { title, stopped, stoppedHelp } = useInvite(code)

  return (
    <div className="mt-4">
      <InviteNote>
        <p>{title}</p>
      </InviteNote>
      <p className="mt-4 text-lg font-bold">
        {stopped
          ? `${stoppedHelp} You can make your account now.`
          : 'Make an account or log in, then join with one tap.'}
      </p>
    </div>
  )
}
