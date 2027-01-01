// The painted picture of a page, right after its heading, like the one of a room on its card. Only on a
// wide window: on a phone it stands in the header (AppHeader).

import { useIsWide } from '../browser/useIsWide'

export default function HeadingArt({ children }) {
  return useIsWide() && children && <div className="heading-art">{children}</div>
}
