// The top of a page under a tab: an arrow back, and the page's h1 beside it.
// With large text the h1 goes under the arrow: it has no room beside it.

import { Link, useLocation, useNavigate } from 'react-router'
import { BackIcon } from '../components/icons'
import { backLabel } from './backLabel'
import HeadingArt from './HeadingArt'

// heading: the ref from usePageTitle. art: the picture of the page, or nothing. back: the address the
// arrow goes to. closesTab: the tab was opened for this page, and the page before is still open in its own
// tab. So the arrow closes this one. A browser can refuse that, and then the arrow goes to back.
export default function PageHeading({ heading, back, art, closesTab = false, children }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const label = backLabel(back)

  // state.back says that the page before is in the browser history. One step
  // back keeps its place (keptPlace.js), a new visit would start at the top.
  // Not when back is another address now: another person was picked on this
  // page. With a modifier key, the link opens in a new tab.
  function handleClick(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    if (closesTab) {
      window.close()
      if (window.closed) {
        event.preventDefault()
      }
      return
    }
    if (state?.back !== back) {
      return
    }
    event.preventDefault()
    navigate(-1)
  }

  return (
    <div className="page-heading @container mt-near">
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
          className="page-title min-w-0 flex-1 pt-[2px] break-words @max-[14rem]:basis-full @max-[14rem]:text-2xl"
        >
          {children}
        </h1>
        <HeadingArt>{art}</HeadingArt>
      </div>
    </div>
  )
}
