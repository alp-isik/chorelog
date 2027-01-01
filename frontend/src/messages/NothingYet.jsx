// What a page says when there is nothing to show, with the way to log a chore: not for the
// logs of someone else, or for days that are over (canLog false).

import PageLink from '../components/PageLink'

export default function NothingYet({ text, canLog = true, className }) {
  return (
    <div className={className}>
      <p className="text-lg break-words text-muted">{text}</p>
      {canLog && (
        <PageLink to="/" className="mt-1">
          Log a chore
        </PageLink>
      )}
    </div>
  )
}
