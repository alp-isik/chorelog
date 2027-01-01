// A row of a list that opens a page: what is in it, and the arrow at its end. The grey under the
// mouse reaches 12 px over both ends of the row.

import { Link } from 'react-router'
import { ForwardIcon } from './icons'

// children: the row, in spans. The rest goes to the Link of React Router (to, state).
export default function RowLink({ children, ...linkProps }) {
  return (
    <Link
      {...linkProps}
      className="-mx-3 flex items-center gap-3 rounded-lg py-2 pr-[5px] pl-3 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
    >
      <span className="min-w-0 flex-1">{children}</span>
      <ForwardIcon />
    </Link>
  )
}
