// "Just looking? Try the app", on the login and register pages: opens a household with invented
// people, a new one for each visitor. It looks like a PageLink, and is a button because it starts
// something.

import { useId } from 'react'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import { ForwardIcon } from '../components/icons'
import { LINK_WORDS } from '../components/PageLink'
import QuestionLine from '../components/QuestionLine'
import ErrorMessage from '../messages/ErrorMessage'

const LABEL = 'Try the app'

export default function TryIt() {
  const { startTrial } = useAuth()
  const { error, saving, save } = useSave()
  const questionId = useId()

  return (
    <>
      <QuestionLine id={questionId} question="Just looking?">
        <button
          type="button"
          onClick={() => save(startTrial, 'Could not start a trial.')}
          aria-disabled={saving}
          aria-describedby={questionId}
          className={`button-text ${LINK_WORDS}`}
        >
          {/* The longer label keeps its room, so the arrow stays where it is. */}
          <span className="grid min-w-0 *:[grid-area:1/1]">
            <span>{saving ? 'Opening…' : LABEL}</span>
            <span aria-hidden="true" className="invisible">
              {LABEL}
            </span>
          </span>
          <ForwardIcon />
        </button>
      </QuestionLine>
      <ErrorMessage text={error?.text} className="mt-1" />
    </>
  )
}
