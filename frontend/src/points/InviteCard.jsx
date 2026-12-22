// On the Points page of someone who is alone in the household, in the place of a podium of
// one: an invitation. Whoever is alone is the owner, so they have the code.

import { useFetch } from '../api/useFetch'
import InviteButton from '../invite/InviteButton'

export default function InviteCard() {
  const household = useFetch('/group')

  return (
    <section className="card mt-4">
      <h2 className="font-marker text-2xl font-bold">A race needs two</h2>
      <p className="mt-1">Invite who you live with. The one with the most points wins the month.</p>
      <InviteButton household={household} />
    </section>
  )
}
