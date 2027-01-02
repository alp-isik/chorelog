// The line under the title of LogSheet and CorrectSheet: "4 pts. Pick one for yesterday." The points
// show once: here on the first screen, else on the blue button or the names.

import { editText, pickText } from './sheetWords'
import SteadyLine from './SteadyLine'

// list: what useNameList returns. where: what useWhere returns. quantity, dayText: of the log.
// loggedText: what the line says once the kind is logged, or null.
export default function PickLine({ chore, list, where, quantity, dayText, loggedText = null }) {
  const { kind, picked, editing, isEmpty } = list
  const usualPoints = where.isEmpty || where.isWaiting ? null : list.usualPoints
  const firstLine = pickText(chore, usualPoints, quantity, dayText, where.roomCount)
  const editLine = editText(list)

  function shownText() {
    if (editing) {
      return editLine
    }
    if (loggedText !== null) {
      return loggedText
    }
    if (isEmpty) {
      return ''
    }
    return kind || picked ? pickText(chore, null, quantity, dayText) : firstLine
  }

  return (
    <SteadyLine
      shown={shownText()}
      others={[firstLine, editLine]}
      bold={dayText !== '' && !editing}
    />
  )
}
