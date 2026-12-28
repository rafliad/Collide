import { InputError } from '../core/index.js'

export function sequence(value: string): number {
  if (!/^[1-9][0-9]{0,9}$/.test(value) || Number(value) > 0xffffffff)
    throw new InputError('BAD_INPUT', 'Enter a ledger number from 1 to 4294967295.')
  return Number(value)
}
