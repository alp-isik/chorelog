// The logo and the name of the app, a link home. In the header on a phone. On a wide window it stands
// over the menu, or over the picture of a page with no menu (BoardPage).

import { Link } from 'react-router'
import PageArt from '../art/PageArt'

// The name is in px, like the logo: with large text it would push the picture and the toggle of the
// header onto another line.
export default function AppName() {
  return (
    <Link
      to="/"
      className="app-logo flex items-center gap-2 rounded-lg font-marker text-[24px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
    >
      <PageArt name="logo/header" />
      <span className="app-name">ChoreLog</span>
    </Link>
  )
}
