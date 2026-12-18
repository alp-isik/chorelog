// The top of a page under a tab: an arrow back, and the page's h1 beside it.

import { Link } from 'react-router'
import { BackIcon } from './icons'

// heading: the ref from usePageTitle. back: the address the arrow goes to.
// backLabel: "Back to Stats".
export default function PageHeading({ heading, back, backLabel, children }) {
  return (
    <div className="mt-4 flex items-start gap-3">
      <Link to={back} aria-label={backLabel} title={backLabel} className="button-icon">
        <BackIcon />
      </Link>
      <h1
        ref={heading}
        tabIndex={-1}
        className="min-w-0 font-marker text-4xl font-bold break-words"
      >
        {children}
      </h1>
    </div>
  )
}
