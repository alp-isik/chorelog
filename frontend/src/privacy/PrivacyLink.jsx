// "What ChoreLog stores about you", under a form for a new account. It opens in a new tab, so nothing
// typed is lost. The address says which form it was: the arrow of that page closes the tab, or goes
// there (PrivacyPage).

import { useLocation } from 'react-router'
import PageLink from '../components/PageLink'

export default function PrivacyLink({ className }) {
  const { pathname, search } = useLocation()

  return (
    <PageLink
      to={`/privacy?from=${encodeURIComponent(pathname + search)}`}
      target="_blank"
      className={className}
    >
      What ChoreLog stores about you
    </PageLink>
  )
}
