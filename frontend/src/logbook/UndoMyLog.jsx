// Your last log of today on the page of its chore, with Undo in one tap, like in the log
// sheet. An older log is removed with the pencil by the logs.

import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import LoggedToday from '../logsheet/LoggedToday'
import ErrorMessage from '../messages/ErrorMessage'
import { useMessages } from '../messages/messages'
import { ALL_NAMES } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { removeLog } from './removeLog'

// log: one of useLogPages. onGone runs when the log is not there any more.
export default function UndoMyLog({ log, timeZone, onGone }) {
  const { error, saving, save } = useSave()
  const { showBriefly } = useMessages()
  const { user } = useAuth()
  const home = useHome()

  function undo() {
    return save(async () => {
      showBriefly(await removeLog(log, user, home))
      onGone()
    }, `Could not undo ${log.chore.name}.`)
  }

  return (
    <div className="relative mt-3">
      <LoggedToday
        log={log}
        chore={log.chore}
        timeZone={timeZone}
        mostRooms={ALL_NAMES}
        // One line of text with it is lower than the button, so only a longer text makes the row higher.
        textRoom="py-2"
        busy={saving}
        undoing={saving}
        onUndo={undo}
      />
      <ErrorMessage text={error?.text} />
    </div>
  )
}
