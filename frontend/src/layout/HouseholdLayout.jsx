// Every page in a household: the page, with the tab bar under it.
// The pages keep room at the bottom (pb-32), so the bar never hides
// their last line. The message at the top is here too (messages.js): it stays
// when the person goes to another page. A trial has its note over every page.

import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { MessageContext } from '../messages/messages'
import Toast from '../messages/Toast'
import { useStatusText } from '../messages/useStatusText'
import TrialNote from '../trial/TrialNote'
import BottomNav from './BottomNav'

export default function HouseholdLayout() {
  const { text, showBriefly } = useStatusText()
  const { user, lostAccess, closeLostAccess } = useAuth()
  const [problem, setProblem] = useState(null)
  const messages = useMemo(() => ({ showBriefly, showProblem: setProblem }), [showBriefly])

  return (
    <MessageContext value={messages}>
      {user.group.trialEndsAt && <TrialNote />}
      <Outlet />
      <BottomNav />
      {/* Not an admin any more: that explains the problem of a save, so it comes first. */}
      <Toast
        text={text}
        problem={lostAccess ?? problem}
        onCloseProblem={lostAccess ? closeLostAccess : () => setProblem(null)}
      />
    </MessageContext>
  )
}
