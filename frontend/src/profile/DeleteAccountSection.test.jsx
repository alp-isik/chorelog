// The delete warning in the account settings: what stays in the household
// when the account is gone. The delete itself is in
// src/pages/AccountSettingsPage.test.jsx.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

it('says that the logs keep their points and show "Deleted member"', async () => {
  saveToken('tok')
  mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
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
  renderApp('/profile/settings')
  const user = userEvent.setup()

  await user.click(await screen.findByRole('button', { name: 'Delete account' }))

  expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
    /Your logs and their points stay there, under the name "Deleted member"\./,
  )
})
