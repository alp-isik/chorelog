// The id of the category with this name. It is made when the home does not have it yet: the form of a
// chore offers a few categories that come with the first chore in them. Safe for a second try after a
// lost answer, and for two admins at once: the API refuses the same name twice, and then the one
// that is there counts.

import { apiRequest } from '../api/request'
import { isSameLabel } from '../chores/optionNames'

export async function findOrMakeCategory(name) {
  try {
    const { category } = await apiRequest('/categories', { method: 'POST', body: { name } })
    return category.id
  } catch (error) {
    if (error.status !== 409) {
      throw error
    }
    const { categories } = await apiRequest('/categories')
    const same = categories.find((category) => isSameLabel(category.name, name))
    if (!same) {
      throw error
    }
    return same.id
  }
}
