// You, on top of the People page: your letters in your color, your name, your role, and the
// 8 colors to pick from. Your name changes in the settings.

import { ROLE_NAMES } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { markOf } from '../people/markOf'
import ColorPicker from './ColorPicker'

// household: the loaded /group (useFetch).
export default function YouCard({ household }) {
  const { user } = useAuth()
  const { letters, fill, text } = markOf(user, [user])

  return (
    <section aria-label="You" className="card @container mt-4">
      {/* With large text, the name goes under the mark: it has no room beside it. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span
          aria-hidden="true"
          className={`flex size-14 shrink-0 -rotate-3 items-center justify-center rounded-sm font-marker text-3xl font-bold ${fill} ${text}`}
        >
          {letters}
        </span>
        <div className="min-w-0 flex-1 @max-[14rem]:basis-full">
          <h2 className="font-marker text-2xl leading-tight font-bold break-words">
            {user.username}
            <span className="font-normal text-muted"> (you)</span>
          </h2>
          <p className="text-muted">{ROLE_NAMES[user.role]}</p>
        </div>
      </div>
      <ColorPicker household={household} />
    </section>
  )
}
