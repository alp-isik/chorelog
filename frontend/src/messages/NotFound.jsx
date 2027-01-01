// What a page says when its chore or room is gone for good, or never was there: to try again can't
// help, so it has the way back.

import PageLink from '../components/PageLink'
import { backLabel } from '../layout/backLabel'

// back: the address that the arrow of the page goes to.
export default function NotFound({ text, back }) {
  return (
    <div className="mt-4">
      <p role="alert" className="font-bold text-danger">
        {text}
      </p>
      <PageLink to={back} className="mt-1">
        {backLabel(back)}
      </PageLink>
    </div>
  )
}
