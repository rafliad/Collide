import { decodeBatch } from '../stellar/decode.js'
import { createModel } from './model.js'

export function load(value: unknown) {
  return createModel(decodeBatch(value))
}

export { match, visual } from '../stellar/visual.js'
