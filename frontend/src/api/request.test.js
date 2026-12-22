import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, saveToken, setAuthHandlers } from './request'

function mockFetchAnswer(status, body) {
  const fetchMock = vi.fn(async () => ({
    ok: status < 400,
    status,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockAuthHandlers() {
  const handlers = { onUnauthorized: vi.fn(), onForbidden: vi.fn() }
  setAuthHandlers(handlers)
  return handlers
}

describe('apiRequest', () => {
  it('sends the token and the body, and returns the answer', async () => {
    saveToken('abc')
    const fetchMock = mockFetchAnswer(201, { id: 7 })

    const data = await apiRequest('/categories', { method: 'POST', body: { name: 'Kitchen' } })

    expect(data).toEqual({ id: 7 })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/categories')
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer abc')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{"name":"Kitchen"}')
  })

  it('sends the new token when the browser storage is full', async () => {
    saveToken('old')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The storage is full.', 'QuotaExceededError')
    })
    const fetchMock = mockFetchAnswer(200, {})

    saveToken('new')
    await apiRequest('/auth/me')

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer new')
  })

  it('sends no Authorization header without a token', async () => {
    const fetchMock = mockFetchAnswer(200, {})

    await apiRequest('/health')

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })

  it("throws the API's error text with the status", async () => {
    mockFetchAnswer(409, { error: 'That email is already registered.' })

    const error = await apiRequest('/auth/register', { method: 'POST', body: {} }).catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.message).toBe('That email is already registered.')
  })

  it('gives a clear error when the answer is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError('Unexpected token <')
        },
      })),
    )

    const error = await apiRequest('/tasks').catch((e) => e)

    expect(error.status).toBe(502)
    expect(error.message).toBe('ChoreLog is not answering. Try again later.')
  })

  it('gives status 0 when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await apiRequest('/tasks').catch((e) => e)

    expect(error.status).toBe(0)
    expect(error.message).toBe("Can't reach ChoreLog. Check your connection.")
  })

  it('gives null for an answer with no body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    )

    expect(await apiRequest('/auth/me', { method: 'DELETE' })).toBeNull()
  })

  it('logs out on a 401 when a token was sent', async () => {
    saveToken('old')
    const handlers = mockAuthHandlers()
    mockFetchAnswer(401, { error: 'Invalid or expired token.' })

    await apiRequest('/tasks').catch(() => {})

    expect(handlers.onUnauthorized).toHaveBeenCalledOnce()
  })

  it('does not log out on a 401 for a token that was replaced while the request ran', async () => {
    saveToken('old')
    const handlers = mockAuthHandlers()
    // A password change on this phone saves a new token before the old request answers.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        saveToken('new')
        return {
          ok: false,
          status: 401,
          json: async () => ({ error: 'Invalid or expired token.' }),
        }
      }),
    )

    const error = await apiRequest('/tasks').catch((e) => e)

    expect(error.status).toBe(401)
    expect(handlers.onUnauthorized).not.toHaveBeenCalled()
  })

  it('logs out on a 401 without a token: another tab logged out', async () => {
    const handlers = mockAuthHandlers()
    mockFetchAnswer(401, { error: 'No token provided.' })

    await apiRequest('/tasks').catch(() => {})

    expect(handlers.onUnauthorized).toHaveBeenCalledOnce()
  })

  it('asks for the user again on a 403', async () => {
    saveToken('abc')
    const handlers = mockAuthHandlers()
    mockFetchAnswer(403, { error: 'Admin access required.' })

    await apiRequest('/tasks/archived').catch(() => {})

    expect(handlers.onForbidden).toHaveBeenCalledOnce()
    expect(handlers.onUnauthorized).not.toHaveBeenCalled()
  })
})

describe('the time limit', () => {
  // Like the browser: an answer that never comes, until the request is stopped.
  const neverAnswers = (url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason))
    })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stops a request with no answer after 15 seconds, and says so', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(neverAnswers))

    const failed = vi.fn()
    apiRequest('/tasks').catch(failed)
    await vi.advanceTimersByTimeAsync(14 * 1000)
    expect(failed).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)

    const [error] = failed.mock.calls[0]
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toBe('ChoreLog did not answer in time. Try again.')
  })

  it('stops an answer that starts and never ends', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, options) => ({
        ok: true,
        status: 200,
        json: () => neverAnswers(url, options),
      })),
    )

    const failed = vi.fn()
    apiRequest('/tasks').catch(failed)
    await vi.advanceTimersByTimeAsync(15 * 1000)

    expect(failed.mock.calls[0][0].message).toBe('ChoreLog did not answer in time. Try again.')
  })
})
