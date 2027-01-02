// The sheet that LogSheet, CorrectSheet and ChangeNamesSheet share. From top to bottom: the title with
// Back and the pencil, a line, what the sheet itself puts there (children), an error, the names, and
// a button. For an admin, the pencil turns a tap on a name into "change it" (NameSheet). A kind
// still opens then, and has a button of its own to change it.

import { EditSwitch } from '../components/EditMode'
import { PencilIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import Toast from '../messages/Toast'
import { NewNameChips } from './NameButtons'
import { opensNames } from './nameOrder'
import NameSheet from './NameSheet'
import OwnName from './OwnName'
import SheetNames from './SheetNames'

// chore: as the API has it. shownChore: the same, with the points of one room when it is done in rooms.
// list: what useNameList returns. quantity, roomCount: for the points on the names. hasPencil: an
// admin can turn the pencil on and off. isHeld: no name can be picked now. keepsText: see Sheet.
// overNames: what stands right over the names, and namesRef is the part with both.
//
// Without the pencil: onPick(option) is a tap on a name, onAdd(label) adds a new one, and
// onOpenKind(option) is a tap on a kind, which else only opens.
export default function SheetWithNames({
  chore,
  shownChore,
  timeZone,
  list,
  quantity = 1,
  roomCount,
  hasPencil = false,
  isHeld = false,
  keepsText = false,
  error,
  line,
  footer,
  overNames,
  namesRef,
  onPick,
  onOpenKind,
  onAdd,
  onListChanged,
  onClose,
  children,
}) {
  const { kind, options, editing, changedName, setChangedName } = list

  function tapName(option) {
    if (opensNames(option, options)) {
      if (editing || !onOpenKind) {
        list.goTo(option.id)
      } else {
        onOpenKind(option)
      }
    } else if (editing) {
      setChangedName(option)
    } else {
      onPick(option)
    }
  }

  const nameProps = {
    chore: shownChore,
    timeZone,
    usualPoints: list.usualPoints,
    quantity,
    roomCount,
    editing,
    busy: editing ? list.busy : isHeld,
    opens: (option) => opensNames(option, options),
    onTap: tapName,
  }
  const addName = editing ? list.addOnly : onAdd
  const newChips = list.mayAdd && (
    <NewNameChips
      ideas={list.ideas}
      busy={nameProps.busy}
      onIdea={addName}
      ownLabel={list.hasKinds && editing && !kind ? 'New kind' : 'Your own'}
      ownOpen={list.ownOpen}
      onOpenOwn={list.openOwn}
    />
  )
  const ownPart = list.mayAdd && list.ownOpen && (
    <OwnName
      fieldRef={list.nameField}
      options={options}
      typed={list.typed}
      onType={list.setTyped}
      nameProps={nameProps}
      onAdd={addName}
    />
  )

  return (
    <Sheet
      tall
      title={kind ? kind.label : shownChore.name}
      titleRef={list.heading}
      onBack={kind ? () => list.goTo(null) : undefined}
      onClose={onClose}
      keepsText={keepsText}
      tools={
        hasPencil && (
          <EditSwitch
            ref={list.editSwitch}
            editing={editing}
            onToggle={list.toggleEditing}
            isInSheet
          />
        )
      }
      line={line}
      footer={footer}
      toast={<Toast text={list.message.text} />}
    >
      {children}
      <div className="relative">
        <ErrorMessage text={list.addError?.text ?? error} className="mb-3" />
      </div>
      {editing && kind && (
        <button type="button" onClick={() => setChangedName(kind)} className="button-text mb-2">
          <PencilIcon />
          Change “{kind.label}”
        </button>
      )}
      <div ref={namesRef} className="scroll-my-3">
        {overNames}
        <SheetNames
          kind={kind}
          names={list.names}
          nameProps={nameProps}
          newChips={newChips}
          ownPart={ownPart}
        />
      </div>

      {changedName && (
        <NameSheet
          chore={chore}
          option={chore.options.find(({ id }) => id === changedName.id) ?? changedName}
          onDone={list.handleNameChanged}
          onListChanged={onListChanged}
          onClose={() => setChangedName(null)}
        />
      )}
    </Sheet>
  )
}
