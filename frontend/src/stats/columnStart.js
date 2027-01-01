// A long list on a wide window goes on in the next column (.wide-list in stats-wide.css). The browser
// would fill them 6, 6, 7. The first ones get the rest: 7, 6, 6.

// Does the row at this index start a new column, when so many rows stand in so many columns?
export function startsColumn(index, rowCount, columnCount) {
  const short = Math.floor(rowCount / columnCount)
  const longColumns = rowCount % columnCount
  const inLong = longColumns * (short + 1)
  if (index === 0) {
    return false
  }
  return index < inLong ? index % (short + 1) === 0 : (index - inLong) % short === 0
}

// The attribute of the <li> that starts the second column.
export function columnStart(index, rowCount) {
  return { 'data-starts-column': startsColumn(index, rowCount, 2) || undefined }
}
