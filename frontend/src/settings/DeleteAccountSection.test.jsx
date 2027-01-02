// The delete warning in the settings: what stays in the household when the account is gone, or
// that the household goes too. The delete itself is in src/pages/SettingsPage.test.jsx.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

// members: everyone in the household. Opens the form.
async function openDelete(members) {
  markLogin()
  mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/household': {
      body: {
        household: {
          id: 3,
          name: 'Flat 4B',
          timeZone: 'Europe/Oslo',
          inviteCode: null,
          members,
        },
      },
    },
  })
  renderApp('/people/settings')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }))
}

const alp = { id: 1, username: 'Alp', role: 'member' }

it('says that the logs keep their points and show "Deleted member"', async () => {
  await openDelete([alp, { id: 2, username: 'Mia', role: 'owner' }])

  expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
    /Your logs stay there, under the name "Deleted member", but you leave the points list\./,
  )
})

it('tells the last one that the household is deleted for good', async () => {
  await openDelete([alp])

  const field = screen.getByLabelText('Current password')
  expect(field).toHaveAccessibleDescription(/Flat 4B is deleted for good, with all its chores/)
  expect(field).not.toHaveAccessibleDescription(/Deleted member/)
})
