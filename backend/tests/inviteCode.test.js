const { CODE_LETTERS, hasBannedWord, newInviteCode } = require('../utils/inviteCode')

// A stand-in for the random source: gives the letters of the texts in turn.
function letters(...texts) {
  const queue = texts.join('').split('')
  return () => CODE_LETTERS.indexOf(queue.shift())
}

describe('a new invite code', () => {
  test('has 8 characters, and none looks like another one or like a vowel', () => {
    for (let i = 0; i < 2000; i += 1) {
      const code = newInviteCode()
      expect(code).toMatch(/^[CDFHJKLMNPQRTVWX256789]{8}$/)
      expect(hasBannedWord(code)).toBe(false)
    }
  })

  test('is made again when it holds a banned word', () => {
    const code = newInviteCode(letters('CFCKCCCC', 'C5HTCCCC', 'CDFHJKLM'))

    expect(code).toBe('CDFHJKLM')
  })
})

describe('the banned word check', () => {
  test('finds a banned word anywhere in the code', () => {
    expect(hasBannedWord('FCKBBBBB')).toBe(true)
    expect(hasBannedWord('BBBWTFBB')).toBe(true)
    expect(hasBannedWord('BBBBBKKK')).toBe(true)
    expect(hasBannedWord('BBBBSTFU')).toBe(true)
  })

  test('reads 5 as S, 6 and 9 as G, 7 as T and 8 as B', () => {
    expect(hasBannedWord('B5HTBBBB')).toBe(true)
    expect(hasBannedWord('BB5XBBBB')).toBe(true)
    expect(hasBannedWord('BBN69BBB')).toBe(true)
    expect(hasBannedWord('BBCN7BBB')).toBe(true)
  })

  test('lets other codes through', () => {
    expect(hasBannedWord('BCDFGHJK')).toBe(false)
    expect(hasBannedWord('2567892B')).toBe(false)
    expect(hasBannedWord('SZBBBBBB')).toBe(false)
  })
})
