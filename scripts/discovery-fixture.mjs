// Copied into the isolated install for the smoke test only.
import { rpc } from '@stellar/stellar-sdk'
rpc.Server.prototype.getContractMethods = async () => [{
  name: 'vote', inputs: [{ name: 'voter', type: 'Address' }, { name: 'candidate', type: 'U32' }],
  outputs: ['Bool'],
}]
