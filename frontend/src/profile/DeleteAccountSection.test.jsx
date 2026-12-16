// The delete warning on the profile page: what stays in the household when
// the account is gone. The delete itself is in src/pages/ProfilePage.test.jsx.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

function noPoints(period) {
  return { body: { period, since: null, timeZone: 'Europe/Oslo', members: [] } }
}

it('says that the logs keep their points and show "Deleted member"', async () => {
  saveToken('tok')
  mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    // The rest of the profile page, empty.
    'GET /api/group/points?period=week': noPoints('week'),
    'GET /api/group/points?period=month': noPoints('month'),
    'GET /api/group/points?period=all': noPoints('all'),
    'GET /api/completions': { body: { completions: [] } },
    'GET /api/group': {
      body: {
        group: {
          id: 3,
          name: 'Flat 4B',
          timeZone: 'Europe/Oslo',
          inviteCode: null,
          members: [{ id: 1, username: 'Alp', role: 'member' }],
        },
      },
    },
  })
  renderApp('/profile')
  const user = userEvent.setup()

  await user.click(await screen.findByRole('button', { name: 'Delete account' }))

  expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
    /Your logs and their points stay there, under the name "Deleted member"\./,
  )
})
