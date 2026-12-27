// Independent fixture oracle only. Keep production code independent of this file.
// Run with Node 24 and @stellar/stellar-sdk 17.5.0 installed at repository root.
const {TransactionBuilder, Networks} = require('@stellar/stellar-sdk')
const assert = require('node:assert/strict')
const sample = require('../fixtures/ledger.json')
const calls = []
for (const r of sample.records) {
  if (!r.successful) continue
  const outer = TransactionBuilder.fromXDR(r.envelope_xdr, Networks.TESTNET)
  assert.equal(Buffer.from(outer.hash()).toString('hex'), r.hash)
  const inner = outer.innerTransaction || outer
  const footprint = inner.toEnvelope().v1?.tx.ext.sorobanData?.resources.footprint
  if (!footprint || inner.operations[0]?.type !== 'invokeHostFunction') continue
  const access = new Map()
  for (const k of footprint.readOnly) access.set(k.toXDR('base64'), 'R')
  for (const k of footprint.readWrite) access.set(k.toXDR('base64'), 'W')
  calls.push({id:r.hash,access})
}
function oracle(calls) {
  const edges = [], count = new Map()
  for (let i=0; i<calls.length; i++) for(let j=i+1; j<calls.length; j++){
    const a=calls[i], b=calls[j]
    const keys=[...a.access.keys()].filter(k=>b.access.has(k) &&
      (a.access.get(k)==='W'||b.access.get(k)==='W')).sort()
    if (!keys.length) continue
    edges.push({pair:[a.id,b.id].sort(),keys})
    for(const k of keys) count.set(k,(count.get(k)||0)+1)
  }
  edges.sort((a,b)=>a.pair.join(':')<b.pair.join(':')?-1:1)
  return {nodes:calls.length,conflictingPairs:edges.length,
    isolated:calls.length-new Set(edges.flatMap(e=>e.pair)).size,
    contestedKeys:count.size,edges}
}
const result=oracle(calls)
if(process.argv.includes('--print')) console.log(JSON.stringify(result,null,2))
else {
  assert.deepEqual(result,require('../fixtures/expected.json'))
  for(const c of require('../fixtures/cases.json')) {
    const report=oracle(c.calls.map(([id,r,w])=>({id,access:new Map([...r.map(k=>[k,'R']),...w.map(k=>[k,'W'])])})))
    assert.deepEqual([report.conflictingPairs,report.isolated,report.contestedKeys],c.expected,c.name)
  }
  console.log('Oracle passed. Compared full edge list and all synthetic counts.')
}
