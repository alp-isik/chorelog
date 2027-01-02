// What stands in the place of data that is not there: why it did not load, with "Try again", or
// "Loading…". The place itself asks first if it must wait:
//
//   if (stats.error || stats.loading) {
//     return <LoadingOrFailed load={stats} />
//   }

import LoadFailed from '../messages/LoadFailed'

// load: what useFetch or useLogPages returns. loadingClassName: the room above "Loading…", another one
// in each place. The error brings its own room.
export default function LoadingOrFailed({ load, loadingClassName = '' }) {
  if (load.error) {
    return <LoadFailed error={load.error} onRetry={load.reload} />
  }
  return <p className={`text-muted ${loadingClassName}`}>Loading…</p>
}
