// On the Points page of someone who is alone in the household, in the place of a podium of
// one: an invitation. Whoever is alone is the owner, so they have the code.

import { useHousehold } from '../household/useHousehold'
import InviteButton from '../invite/InviteButton'
import CardHeading from '../components/CardHeading'

export default function InviteCard() {
  const household = useHousehold()

  return (
    <section className="page-card pb-[16px]">
      <CardHeading>A race needs two</CardHeading>
      <p className="mt-part">
        Invite the people you live with. The one with the most points wins the month.
      </p>
      <InviteButton household={household} />
    </section>
  )
}
