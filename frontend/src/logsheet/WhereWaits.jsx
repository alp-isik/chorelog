// In the place of "Where", until the rooms of the home are loaded: a log without them could count for
// the whole home. When they did not load, it says why, with "Try again".

import LoadFailed from '../messages/LoadFailed'
import StatusMessage from '../messages/StatusMessage'

// where: what useWhere returns.
export default function WhereWaits({ where }) {
  const { isWaiting, loadError, reload } = where

  return (
    <>
      <StatusMessage
        text={isWaiting && !loadError ? 'Loading the rooms…' : null}
        className="mt-2 mb-3 text-muted"
      />
      {loadError && (
        <div className="mb-4">
          <LoadFailed title="The rooms did not load." error={loadError} onRetry={reload} />
        </div>
      )}
    </>
  )
}
