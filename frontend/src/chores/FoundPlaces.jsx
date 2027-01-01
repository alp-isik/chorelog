// The rooms that a search on Chores finds, over the chores that it finds. A tap opens one, like the row
// over the list does.

import { ForwardIcon } from '../components/icons'

// places: from findPlaces. onOpen gets the id of the tapped one.
export default function FoundPlaces({ places, onOpen }) {
  return (
    <ul aria-label="Rooms" className="mt-near divide-y-2 divide-ink/15">
      {places.map(({ id, name }) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onOpen(id)}
            className="button-row font-marker text-lg"
          >
            <span className="min-w-0 break-words">{name}</span>
            <ForwardIcon />
          </button>
        </li>
      ))}
    </ul>
  )
}
