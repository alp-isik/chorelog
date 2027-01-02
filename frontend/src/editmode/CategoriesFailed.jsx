// In a sheet that asks where a chore is done: the categories did not load, so only the rooms are on offer.

import LoadFailed from '../messages/LoadFailed'

// categories: from useFetch. Shows nothing when they loaded.
export default function CategoriesFailed({ categories }) {
  if (!categories.error) {
    return null
  }
  return (
    <LoadFailed
      title="Laundry, Trash and the other categories did not load, so a chore can't go there now."
      error={categories.error}
      onRetry={categories.reload}
    />
  )
}
