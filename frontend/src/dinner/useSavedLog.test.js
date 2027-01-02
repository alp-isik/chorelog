import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSavedLog } from './useSavedLog'

const log = { id: 50 }

function setUp() {
  const chore = { id: 7, myLogsToday: [] }
  return renderHook((props) => useSavedLog(props.chore), { initialProps: { chore } })
}

it('knows the log until the list of chores loads again', () => {
  const { result, rerender } = setUp()
  expect(result.current.isKnown).toBe(false)

  act(() => result.current.keep(log))
  expect(result.current).toMatchObject({ isKnown: true, log })

  rerender({ chore: { id: 7, myLogsToday: [log] } })
  expect(result.current.isKnown).toBe(false)
})

it('knows the log also when the list loaded again while it was on its way', () => {
  const { result, rerender } = setUp()
  // The click holds this one until the answer is there.
  const { keep } = result.current

  rerender({ chore: { id: 7, myLogsToday: [] } })
  act(() => keep(log))

  expect(result.current).toMatchObject({ isKnown: true, log })
})
