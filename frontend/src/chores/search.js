// The search over the chore list. Letter case, the order of the words and small words such as "the"
// don't count. What has every typed word is found. Only when nothing has: what has them with another
// ending or in a word that means the same (sameWords.js), and else what is close, with some of them.

import { activeOptions } from './chorePoints'
import { SAME_WORDS, SMALL_WORDS } from './sameWords'

// The whole word "pet" or "pets", not "carpet" or "petunias".
const PET = /\bpets?\b/gi
const ANIMALS = 'dogs cats rabbits hamsters birds fish'

const MAX_CLOSE = 5
// A word in more chores than this, such as "clean", does not say which one is meant.
const MAX_WITH_WORD = 5

// The text holds the search text. An empty search matches all.
export function matchesText(text, search) {
  return text.toLowerCase().includes(search.trim().toLowerCase())
}

const splitWords = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u)

// The words that count: "pay the bills" is "pay" and "bills".
function searchWords(search) {
  return splitWords(search.replace(/['’]/g, '')).filter((word) => word && !SMALL_WORDS.has(word))
}

const startsAWord = (text, start) => splitWords(text).some((word) => word.startsWith(start))

// The text holds the search text, or a word that starts with each of its words.
export function matchesWords(text, search) {
  const words = searchWords(search)
  const hasAll = words.length > 0 && words.every((word) => startsAWord(text, word))
  return hasAll || matchesText(text, search)
}

// The name of a chore, its category and its list. "Feed the pet" is found as "Feed the dog" too. Not by
// the category Pets: a search for the dog must not show the litter box.
export function textOfChore({ name, category, options }) {
  const labels = activeOptions({ options }).map(({ label }) => label)
  return [name.replace(PET, `$& ${ANIMALS}`), category?.name ?? '', ...labels].join('\n')
}

// The word with no ending ("mopping" is "mop"), and what means the same: "hoover" is "vacuum". From 3
// letters on, the start of a word is enough.
function likeWords(word) {
  const start = word.replace(/(?<=.{3})(ping|ing|es|s)$/, '')
  const same = SAME_WORDS.filter(
    (words) => start.length >= 3 && words.some((one) => one.startsWith(start)),
  )
  return [start, ...same.flat()]
}

function hasLikeWord(text, word) {
  return likeWords(word).some((like) => startsAWord(text, like))
}

// textOf(item): all that it can be found by, one on each line. Returns { found, close }. close: only when
// nothing is found, the closest first.
export function searchItems(items, textOf, search) {
  const all = items.map((item) => ({ item, text: textOf(item) }))
  const itemsWith = (matches) => all.filter(({ text }) => matches(text)).map(({ item }) => item)
  const words = searchWords(search)

  const exact = itemsWith((text) => matchesWords(text, search))
  if (exact.length > 0 || words.length === 0) {
    return { found: exact, close: [] }
  }
  const alike = itemsWith((text) => words.every((word) => hasLikeWord(text, word)))
  if (alike.length > 0) {
    return { found: alike, close: [] }
  }
  return { found: [], close: closeItems(all, words) }
}

// The most words first. With as many, the later word counts: "wash windows" is about windows.
function closeItems(all, words) {
  const telling = words.filter(
    (word) => all.filter(({ text }) => hasLikeWord(text, word)).length <= MAX_WITH_WORD,
  )
  return all
    .map(({ item, text }) => {
      const hits = telling.filter((word) => hasLikeWord(text, word))
      return { item, count: hits.length, last: telling.lastIndexOf(hits.at(-1)) }
    })
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, MAX_CLOSE)
    .map(({ item }) => item)
}
