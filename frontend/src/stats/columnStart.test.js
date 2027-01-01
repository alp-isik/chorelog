import { describe, expect, it } from 'vitest'
import { startsColumn } from './columnStart'

function columnLengths(rowCount, columnCount) {
  const lengths = [0]
  for (let index = 0; index < rowCount; index++) {
    if (startsColumn(index, rowCount, columnCount)) {
      lengths.push(0)
    }
    lengths[lengths.length - 1]++
  }
  return lengths
}

describe('a long list in columns', () => {
  it('has its longest columns first', () => {
    expect(columnLengths(19, 3)).toEqual([7, 6, 6])
    expect(columnLengths(20, 3)).toEqual([7, 7, 6])
    expect(columnLengths(21, 3)).toEqual([7, 7, 7])
    expect(columnLengths(19, 2)).toEqual([10, 9])
  })
})
