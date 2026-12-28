import { useState } from 'react'
import { Copy, Check, PanelRight, ArrowRight, EyeOff, RotateCcw, KeyRound } from 'lucide-react'
import type { Common, Model } from './model.js'

function Value({ value, name, tag }: { value: string; name: string; tag?: string | undefined }) {
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback('Copied')
    } catch {
      setFeedback('Copy unavailable. Select the full value.')
    }
    setTimeout(() => setFeedback(''), 2400)
  }
  return (
    <div className="value">
      <details>
        <summary>
          <code>{tag ?? (value.length > 22 ? value.slice(0, 7) + '…' + value.slice(-12) : value)}</code>
        </summary>
        <code>{value}</code>
      </details>
      <button title={'Copy ' + name} aria-label={'Copy ' + name} onClick={copy}>
        {feedback === 'Copied' ? <Check /> : <Copy />}
      </button>
      <small role="status">{feedback}</small>
    </div>
  )
}

function Access({ mode }: { mode: string }) {
  return <span className={'access ' + mode}>{mode === 'R' ? 'R · Read' : 'W · Write'}</span>
}

function FullKey({ model, value }: { model: Model; value: string }) {
  const info = model.batch.keys.get(value)
  return (
    <>
      <small>{info ? info.kind + ' · Base64' : 'Synthetic key'}</small>
      <Value value={value} name="key" tag={model.tags.get(value)} />
    </>
  )
}

type Props = Common & { exclude: (key?: string) => void; excluded: string | undefined }

export function Inspector({ model, selection, select, exclude, excluded }: Props) {
  const { batch, calls, original, label, mode } = model
  function keyView(key: string) {
    const stat = original.hotspots.find((h) => h.key === key)
    return (
      <>
        <div className="title">
          <KeyRound />
          <h3>{batch.keys.get(key)?.label ?? key}</h3>
        </div>
        <FullKey model={model} value={key} />
        {stat && (
          <>
            <dl>
              <dt>{excluded ? 'Original affected pairs' : 'Affected pairs'}</dt>
              <dd>{stat.affectedPairs}</dd>
              <dt>{excluded ? 'Originally the only cause' : 'Only cause'}</dt>
              <dd>{stat.exclusivePairs}</dd>
              <dt>Readers / writers</dt>
              <dd>
                {stat.readers} / {stat.writers}
              </dd>
            </dl>
            <button className="primary" onClick={() => exclude(excluded === key ? undefined : key)}>
              {excluded === key ? (
                <>
                  <RotateCcw />
                  Reset exclusion
                </>
              ) : (
                <>
                  <EyeOff />
                  {excluded ? 'Exclude this key instead' : 'Exclude key'}
                </>
              )}
            </button>
            <small>Hypothetical only. This does not change the ledger.</small>
          </>
        )}
        <h4>Calls touching this key</h4>
        {batch.calls
          .filter((c) => c.readWrite.includes(key) || c.readOnly.includes(key))
          .map((c) => (
            <div className="entry" key={c.id}>
              <div className="between">
                <button onClick={() => select({ id: c.id })}>
                  Inspect call <ArrowRight />
                </button>
                <Access mode={mode(c.id, key)} />
              </div>
              <Value value={c.id} name="call ID" />
            </div>
          ))}
      </>
    )
  }
  function content() {
    if (!selection) return <p>Select a call or key to inspect its footprint.</p>
    if ('key' in selection) return keyView(selection.key)
    if ('id' in selection) {
      const id = selection.id
      const call = calls.get(id)!
      return (
        <>
          <h3>Call footprint</h3>
          <Value value={id} name="call ID" />
          <h4>Declared keys ({call.readOnly.length + call.readWrite.length})</h4>
          {[...call.readWrite, ...call.readOnly].map((key) => (
            <div className="entry" key={key}>
              <div className="between">
                <button onClick={() => select({ key })}>
                  {label(key)} <ArrowRight />
                </button>
                <Access mode={mode(id, key)} />
              </div>
              <FullKey model={model} value={key} />
            </div>
          ))}
        </>
      )
    }
    const { pair, keys } = selection.edge
    return (
      <>
        <h3>Conflicting pair</h3>
        {pair.map((id, i) => (
          <div key={id}>
            <small>Call {i + 1}</small>
            <Value value={id} name="call ID" />
          </div>
        ))}
        <h4>Contributing keys ({keys.length})</h4>
        {keys.map((key) => (
          <div className="entry" key={key}>
            <button onClick={() => select({ key })}>
              {label(key)} <ArrowRight />
            </button>
            <FullKey model={model} value={key} />
            {pair.map((id, i) => (
              <div className="between" key={id}>
                Call {i + 1}
                <Access mode={mode(id, key)} />
              </div>
            ))}
          </div>
        ))}
      </>
    )
  }
  return (
    <section id="inspector" tabIndex={-1}>
      <div className="bar">
        <h2>
          <PanelRight />
          Inspector
        </h2>
        <small>
          {selection && ('key' in selection ? 'Ledger key' : 'id' in selection ? 'Call' : 'Pair')}
        </small>
      </div>
      <div className="body" key={JSON.stringify(selection)}>
        {excluded && <p>Original permissions shown. Pair causes reflect the exclusion.</p>}
        {content()}
      </div>
    </section>
  )
}
