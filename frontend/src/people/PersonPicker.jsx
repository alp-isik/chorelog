// The buttons that show everyone or one person, on Stats and on How often:
// Everyone, you, then the others, each person with a dot in their color.

import { useId } from 'react'
import PersonDot from './PersonDot'

// legend: what the choice is for, for screen readers ("Show logs of").
// picked: an id, or null for everyone.
export default function PersonPicker({ legend, members, userId, picked, onPick }) {
  const name = useId()
  const you = members.filter((member) => member.id === userId)
  const others = members.filter((member) => member.id !== userId)
  const choices = [
    { id: null, label: 'Everyone' },
    ...you.map((member) => ({ id: member.id, label: 'You', member })),
    ...others.map((member) => ({ id: member.id, label: member.username, member })),
  ]

  return (
    // min-w-0: a fieldset is else as wide as its longest word, so a long name would
    // not break.
    <fieldset className="mt-4 min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map(({ id, label, member }) => (
          <label key={id ?? 'everyone'} className="choice flex max-w-full items-center gap-1.5">
            <input
              type="radio"
              name={name}
              checked={picked === id}
              onChange={() => onPick(id)}
              className="sr-only"
            />
            {member && <PersonDot person={member} members={members} />}
            <span className="min-w-0 break-words">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
