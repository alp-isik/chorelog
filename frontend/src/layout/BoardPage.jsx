// The frame of a page with no menu, such as "Log in" or "Privacy". On a wide window: the logo, the
// name and a large painted picture on the board, and the page beside them on a card of paper. On a
// phone, only the page.

import PageArt from '../art/PageArt'
import { useIsWide } from '../browser/useIsWide'
import TrialNote from '../trial/TrialNote'
import AppName from './AppName'
import './board-page.css'

// art: the picture, like 'pages/login-door'. It shows only on a wide window: a page that has it beside
// its heading hides that one there. tagline: a line under the name.
export default function BoardPage({ art, tagline, className = 'page', children }) {
  const isWide = useIsWide()

  return (
    <div className="board-page">
      {isWide && (
        <div className="board-side">
          <AppName />
          {tagline && <p className="text-xl text-pretty text-muted">{tagline}</p>}
          <PageArt name={art} />
          <TrialNote />
        </div>
      )}
      <main className={className}>{children}</main>
    </div>
  )
}
