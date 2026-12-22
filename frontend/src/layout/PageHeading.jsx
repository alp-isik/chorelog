// The top of a page under a tab: an arrow back, and the page's h1 beside it.
// With large text the h1 goes under the arrow: it has no room beside it.

import { Link, useLocation, useNavigate } from 'react-router'
import { BackIcon } from '../components/icons'
import { backLabel } from './backLabel'

// heading: the ref from usePageTitle. back: the address the arrow goes to.
export default function PageHeading({ heading, back, children }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const label = backLabel(back)

  // state.back says that the page before is in the browser history. One step
  // back keeps its place (keptPlace.js), a new visit would start at the top.
  // Not when back is another address now: another person was picked on this
  // page. With a modifier key, the link opens in a new tab.
  function handleClick(event) {
    if (state?.back !== back || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    event.preventDefault()
    navigate(-1)
  }

  return (
    <div className="@container mt-4">
      <div className="flex flex-wrap items-start gap-3">
        <Link
          to={back}
          replace={Boolean(state?.back)}
          onClick={handleClick}
          aria-label={label}
          title={label}
          className="button-icon"
        >
          <BackIcon />
        </Link>
        <h1
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 font-marker text-4xl font-bold break-words @max-[14rem]:basis-full @max-[14rem]:text-2xl"
        >
          {children}
        </h1>
      </div>
    </div>
  )
}
