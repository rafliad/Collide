import { InputError } from '../core/index.js'

export function ledgerQuery(url: URL): string {
  const params = [...url.searchParams]
  if (url.pathname !== '/api/testnet/ledger' || params.length !== 1 || params[0]?.[0] !== 'sequence')
    throw new InputError('BAD_INPUT', 'Expected one ledger sequence.')
  return params[0][1]
}
