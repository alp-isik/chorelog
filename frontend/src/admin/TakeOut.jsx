// "Take out this room" at the end of the sheet of a room or a floor, and "Delete this chore" at the end
// of the one of a chore that nobody ever logged. It asks first, in the same place,
// and says what goes and what stays.

import ConfirmStep from '../components/ConfirmStep'
import { TrashIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'

// thing: "room", "floor" or "chore". children: the question. errorText: of this action. onOpen: it asks now.
export default function TakeOut({
  verb = 'Take out',
  thing,
  errorText,
  onOpen,
  onTakeOut,
  children,
}) {
  const part = useOpenPart(() => {})

  function handleOpen() {
    onOpen()
    part.open()
  }

  return (
    <div className="mt-3">
      {part.isOpen ? (
        <ConfirmStep
          danger
          confirmLabel={`${verb} ${thing}`}
          onConfirm={onTakeOut}
          onCancel={part.close}
        >
          {children}
        </ConfirmStep>
      ) : (
        <button ref={part.openButton} type="button" onClick={handleOpen} className="button-text">
          <TrashIcon />
          {verb} this {thing}
        </button>
      )}
      <ErrorMessage text={part.isOpen ? errorText : null} className="mt-2" />
    </div>
  )
}
