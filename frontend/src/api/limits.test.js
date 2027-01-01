import { expect, it } from 'vitest'
import apiLimits from '../../../backend/utils/limits'
import * as limits from './limits'

it('the forms stop at the same limits as the API', () => {
  expect({ ...limits }).toEqual(apiLimits)
})
