// A link to another page of the app: its name and the arrow, with no box around it. A box is
// for the main action of a form or a page.

import { Link } from 'react-router'
import { ForwardIcon } from './icons'

// children: the words. The rest goes to the Link of React Router (to, state).
export default function PageLink({ className = '', children, ...linkProps }) {
  return (
    <Link {...linkProps} className={`button-text font-marker text-lg ${className}`}>
      <span className="min-w-0 break-words">{children}</span>
      <ForwardIcon />
    </Link>
  )
}
