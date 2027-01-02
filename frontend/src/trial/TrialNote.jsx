// The slim note of a trial, under the header of every page, or at the side of a wide window: that the people are invented, when it
// ends, and the way to an account. What an account keeps stands there (KeepTrialPage).

import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { ForwardIcon } from '../components/icons'
import { useToday } from '../time/useToday'
import { trialEndText } from './trialEnd'

const KEEP_PAGE = '/keep-trial'
// The page to keep the trial, and an invite: an account made from here would not join it.
const PAGES_WITHOUT_NOTE = [KEEP_PAGE, '/start']

export default function TrialNote() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const todayKey = useToday(user?.household?.timeZone)

  if (!user?.household?.trialEndsAt || PAGES_WITHOUT_NOTE.includes(pathname)) {
    return null
  }

  return (
    <aside
      aria-label="Trial"
      className="trial-note mt-near flex flex-wrap items-center justify-between gap-x-3 rounded-sm bg-sticky px-[12px] text-sm/5 text-on-sticky"
    >
      <p className="min-w-0 py-[2px]">
        <strong>Trial with invented people</strong>
        <br />
        Ends {trialEndText(user.household, todayKey)}
      </p>
      <Link to={KEEP_PAGE} className="button-text gap-0 focus-visible:outline-on-sticky">
        Make an account
        <ForwardIcon />
      </Link>
    </aside>
  )
}
