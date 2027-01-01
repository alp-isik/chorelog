// The rooms and floors of the household, as the API has them: HouseholdLayout loads them once for
// every page. A home where nobody set up rooms has none, and a chore there has no place.

import { createContext, useContext, useMemo } from 'react'
import { useFetch } from '../api/useFetch'

const NO_ROOMS = { floors: [], rooms: [] }

export const HomeContext = createContext({
  ...NO_ROOMS,
  isKnown: true,
  isLoading: false,
  changing: false,
  error: null,
  reload() {},
  reloadOld() {},
})

// { floors: [{ id, name }], rooms: [{ id, name, kind, picture, floorId, inWholeHome }], isKnown, isLoading,
// changing, error, reload, reloadOld }. isKnown: false until they are loaded. The rest: see useFetch.
// Chores does not wait for them, as a chore can be logged without them.
export function useHome() {
  return useContext(HomeContext)
}

export function useLoadedHome() {
  const { data, error, loading, changing, reload, reloadOld } = useFetch('/rooms')
  return useMemo(
    () => ({
      // After an error, the old rooms are not true any more.
      ...(error || !data ? NO_ROOMS : data),
      isKnown: data !== null && !error,
      isLoading: loading,
      changing,
      error,
      reload,
      reloadOld,
    }),
    [data, error, loading, changing, reload, reloadOld],
  )
}
