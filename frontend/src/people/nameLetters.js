// The letters that stand for people on the podium and on the person marks:
// the first letter of each name, or two letters for people in the same list
// with the same first letter.

// names: ['Mia', 'Leo', 'Max'] gives ['Mi', 'L', 'Ma'].
export function nameLetters(names) {
  const initials = names.map((name) => Array.from(name)[0].toUpperCase())
  return names.map((name, index) => {
    const isShared = initials.filter((initial) => initial === initials[index]).length > 1
    return isShared ? Array.from(name).slice(0, 2).join('') : initials[index]
  })
}
