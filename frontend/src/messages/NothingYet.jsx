// What a page says when there is nothing to show, with the way to log a chore: not for the
// logs of someone else (canLog false).

import { Link } from 'react-router'

export default function NothingYet({ text, canLog = true, className }) {
  return (
    <div className={className}>
      <p className="text-lg break-words text-muted">{text}</p>
      {canLog && (
        <Link to="/" className="button-outline mt-3 inline-block">
          Log a chore
        </Link>
      )}
    </div>
  )
}
