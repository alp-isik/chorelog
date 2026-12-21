// The picture of each category of the household (categoryPictures.js), from
// its list of categories. null until the list has loaded, or when it failed:
// then a category with a known word still gets its picture.

import { useMemo } from 'react'
import { useFetch } from '../useFetch'
import { categoryPictures } from './categoryPictures'

export function useCategoryPictures() {
  const { data } = useFetch('/categories')
  return useMemo(() => (data ? categoryPictures(data.categories) : null), [data])
}
