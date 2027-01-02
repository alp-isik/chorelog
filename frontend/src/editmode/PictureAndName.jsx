// The name and the picture of a category or a room, side by side in its form, with the error under both.
// The picture comes after the name, as in the heading on Chores.
// Every other prop goes to the input.

import { useId } from 'react'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'
import CategoryPicture from './CategoryPicture'

// picture: the name of a picture, or null for the one by the name. isNameWrong: errorText is about
// the name.
export default function PictureAndName({
  label,
  name,
  onName,
  picture,
  onPicture,
  errorText,
  isNameWrong,
  ...inputProps
}) {
  const errorId = useId()

  return (
    <div className="relative">
      {/* With large text, the picture goes under the name. */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-40">
          <FormField
            label={label}
            errorId={isNameWrong ? errorId : undefined}
            value={name}
            onChange={(event) => onName(event.target.value)}
            {...inputProps}
          />
        </div>
        <CategoryPicture name={name} picked={picture} onPick={onPicture} />
      </div>
      <ErrorMessage id={errorId} text={errorText} className="mt-1" />
    </div>
  )
}
