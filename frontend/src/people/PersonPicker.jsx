// The row that shows everyone or one person, on History and on How often: Everyone, you, then the
// others, each with their mark and the name under it. A long name ends in
// "...", and its tooltip has all of it.

import { useId } from 'react'
import { PeopleIcon } from '../components/icons'
import PersonMark from './PersonMark'

// legend: what the choice is for, for screen readers ("Show logs of").
// picked: an id, or null for everyone.
export default function PersonPicker({ legend, members, userId, picked, onPick, className }) {
  const name = useId()
  const you = members.filter((member) => member.id === userId)
  const others = members.filter((member) => member.id !== userId)
  const choices = [
    { id: null, label: 'Everyone' },
    ...you.map((member) => ({ id: member.id, label: 'You', member })),
    ...others.map((member) => ({ id: member.id, label: member.username, member })),
  ]

  return (
    // min-w-0: without it, a fieldset is as wide as its longest word, and a long name can't end in "...".
    <fieldset className={`min-w-0 ${className}`}>
      <legend className="sr-only">{legend}</legend>
      <div className="-ml-1 flex flex-wrap gap-x-2 gap-y-3">
        {choices.map(({ id, label, member }) => (
          <label key={id ?? 'everyone'} title={label} className="person-choice">
            <input
              type="radio"
              name={name}
              checked={picked === id}
              onChange={() => onPick(id)}
              className="sr-only"
            />
            {member ? (
              <PersonMark person={member} members={members} className="person-choice-mark" />
            ) : (
              <span className="person-choice-mark grid place-items-center rounded-sm border-2 border-ink bg-paper text-ink [&>svg]:size-6">
                <PeopleIcon />
              </span>
            )}
            <span className="max-w-full truncate">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
