// The random id of a new log or chore: a retry sends the same one.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi, sentIds } from '../test/helpers'
import { postOnce } from './postOnce'

const URL = '/api/tasks/1/complete'
const lost = () => {
  throw new TypeError('Failed to fetch')
}

let routes
let fetchMock

beforeEach(() => {
  routes = { [`POST ${URL}`]: { status: 201, body: {} } }
  fetchMock = mockApi(routes)
})

const send = (body = {}) => postOnce('/tasks/1/complete', body).catch(() => {})
const ids = () => sentIds(fetchMock, URL)

describe('postOnce', () => {
  it('sends the same id again after a lost answer, and a new one after that worked', async () => {
    routes[`POST ${URL}`] = lost
    await send()
    await send()
    routes[`POST ${URL}`] = { status: 201, body: {} }
    await send()
    await send()

    const [first, second, third, fourth] = ids()
    expect(first).toMatch(/^[0-9a-f]{32}$/)
    expect([second, third]).toEqual([first, first])
    expect(fourth).not.toBe(first)
  })

  it('sends a new id when the body is another one: that is not a retry', async () => {
    routes[`POST ${URL}`] = lost
    await send({ quantity: 1 })
    await send({ quantity: 2 })

    const [first, second] = ids()
    expect(second).not.toBe(first)
  })

  it('sends a new id 10 minutes later', async () => {
    const start = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start)
    routes[`POST ${URL}`] = lost
    await send()
    clock.mockReturnValue(start + 11 * 60 * 1000)
    await send()

    const [first, second] = ids()
    expect(second).not.toBe(first)
  })
})
