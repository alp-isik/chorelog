// You, on top of the People page: your letters in your color, your name, your role, the
// 8 colors to pick from, your time off, and "Log out". Your name changes in the settings.

import LogOutRow from '../auth/LogOutRow'
import { ROLE_NAMES } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { markOf } from '../people/markOf'
import ColorPicker from './ColorPicker'
import TimeOff from './TimeOff'

// household, daysOff: the loaded /household and /days-off (useFetch). isOffToday: said as in the list of
// the others.
export default function YouCard({ household, daysOff, isOffToday }) {
  const { user } = useAuth()
  const { letters, fill, text } = markOf(user, [user])

  return (
    <section aria-label="You" className="page-card pb-[16px]">
      <div className="card-head">
        <span
          aria-hidden="true"
          className={`flex size-10 shrink-0 -rotate-3 items-center justify-center rounded-sm font-marker text-2xl font-bold ${fill} ${text}`}
        >
          {letters}
        </span>
        <h2 className="card-title">
          {user.username}
          <span className="font-normal text-muted"> (you)</span>
        </h2>
      </div>
      <p className="mt-part text-muted">
        {ROLE_NAMES[user.role]}
        {isOffToday && ', off today'}
      </p>
      <ColorPicker household={household} />
      <TimeOff daysOff={daysOff} />
      <div className="-mb-[12px] border-t-2 border-ink/15">
        <LogOutRow />
      </div>
    </section>
  )
}
