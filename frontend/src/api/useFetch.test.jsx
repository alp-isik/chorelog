// When a page loads its data again by itself: the app comes back to the
// front. Quiet: the old data stays, also when the load fails.

import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findMessage, mockApi, sentBodies } from '../test/helpers'
import { useFetch } from './useFetch'

const PATH = 'GET /api/things'

function Page({ options }) {
  const things = useFetch('/things', options)
  if (things.error) {
    return <p role="alert">{things.error.message}</p>
  }
  return <p>{things.loading ? 'Loading' : things.data.name}</p>
}

let now
let routes
let fetchMock

beforeEach(() => {
  now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  routes = { [PATH]: { body: { name: 'first' } } }
  fetchMock = mockApi(routes)
})

afterEach(() => {
  delete document.visibilityState
})

async function showPage(options) {
  render(<Page options={options} />)
  await screen.findByText('first')
  routes[PATH] = { body: { name: 'second' } }
}

// The app comes back a number of seconds later.
async function comeBack(seconds, event = 'visibilitychange') {
  now += seconds * 1000
  await act(async () => {
    if (event === 'focus') {
      window.dispatchEvent(new Event('focus'))
    } else {
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })
}

const loads = () => sentBodies(fetchMock, 'GET', '/api/things').length

describe('the app comes back to the front', () => {
  it('loads the data again, without "Loading"', async () => {
    await showPage()
    let answer
    routes[PATH] = () => new Promise((resolve) => (answer = resolve))

    await comeBack(6)
    expect(screen.getByText('first')).toBeInTheDocument()
    await act(async () => answer({ body: { name: 'second' } }))

    expect(screen.getByText('second')).toBeInTheDocument()
  })

  it('does so for a window that gets the focus', async () => {
    await showPage()
    await comeBack(6, 'focus')
    expect(await screen.findByText('second')).toBeInTheDocument()
  })

  it('loads nothing within 5 seconds of the last load, or when the app goes away', async () => {
    await showPage()
    await comeBack(4)
    expect(loads()).toBe(1)

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    await comeBack(60)
    expect(loads()).toBe(1)
  })

  it('both events at once load it one time', async () => {
    await showPage()
    await comeBack(6)
    await comeBack(0, 'focus')
    await screen.findByText('second')
    expect(loads()).toBe(2)
  })

  it('waits while a sheet is open', async () => {
    await showPage()
    const sheet = document.createElement('dialog')
    sheet.setAttribute('open', '')
    document.body.append(sheet)

    await comeBack(60)
    expect(loads()).toBe(1)

    sheet.remove()
    await comeBack(0)
    expect(await screen.findByText('second')).toBeInTheDocument()
  })

  it('keeps the old data when the load fails, and shows no error', async () => {
    await showPage()
    routes[PATH] = { status: 503, body: { error: 'The database is down.' } }

    await comeBack(6)
    await waitFor(() => expect(loads()).toBe(2))
    expect(screen.getByText('first')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('takes an error away when the load works again', async () => {
    routes[PATH] = { status: 503, body: { error: 'The database is down.' } }
    render(<Page />)
    await findMessage('alert', 'The database is down.')
    routes[PATH] = { body: { name: 'second' } }

    await comeBack(6)
    expect(await screen.findByText('second')).toBeInTheDocument()
  })

  it('leaves a list alone that must not move', async () => {
    await showPage({ refreshOnReturn: false })
    await comeBack(60)
    expect(loads()).toBe(1)
  })

  it('shows the error when what the page shows is gone', async () => {
    await showPage()
    routes[PATH] = { status: 404, body: { error: 'This chore is gone already.' } }

    await comeBack(6)
    expect(await findMessage('alert', 'This chore is gone already.')).toBeInTheDocument()
  })
})
