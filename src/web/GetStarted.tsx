import { createPortal } from 'react-dom'
import { useRef, useState } from 'react'
import { Check, Copy, Download, X } from 'lucide-react'
import { excludeKey } from '../core/index.js'
import type { Model } from './model.js'
import './start.css'

const paths = ['Demo', 'Compare', 'CLI', 'MCP'] as const
const archive = import.meta.env.DEV ? '/dist/collide-preview.tgz' : '/collide-preview.tgz'

function Snippet({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Select the text and copy it manually.')
    }
  }
  return (
    <div className="snippet">
      <code>{text}</code>
      <button aria-label={'Copy ' + label} title={'Copy ' + label} onClick={copy}>
        {status === 'Copied' ? <Check /> : <Copy />}
      </button>
      {status && <small role="status">{status}</small>}
    </div>
  )
}

function Demo({ example }: { example: Model }) {
  const [removed, toggle] = useState(false)
  const key = example.original.hotspots[0]!.key
  const label = example.label(key)
  const before = example.original
  const report = removed ? excludeKey(example.batch.calls, key) : before
  const ids = [...new Set(before.edges.flatMap(edge => edge.pair))]
  const points = ids.map((_, i) => {
    const angle = 2 * Math.PI * i / ids.length + Math.PI / 4
    return { x: 80 + 71 * Math.cos(angle), y: 80 + 71 * Math.sin(angle) }
  })
  return (
    <>
      <small>Recorded Testnet · Ledger {example.batch.ledger}</small>
      <h2>Why do these calls collide?</h2>
      <p>Each dot is a call. A line connects calls that share a storage key when at least one requests write access.</p>
      <div className="mini-map">
        <svg viewBox="0 0 160 160" aria-hidden="true">
          {report.edges.map(({ pair: [a, b] }) => {
            const from = points[ids.indexOf(a)]!
            const to = points[ids.indexOf(b)]!
            return <line key={a + b} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          })}
          {points.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r="6" />)}
        </svg>
        <div>
          <div aria-live="polite"><strong>{report.conflictingPairs}</strong> conflicting pairs</div>
          <button onClick={() => toggle(!removed)}>{removed ? 'Restore ' : 'Exclude '}{label}</button>
        </div>
      </div>
      <p>{removed
        ? 'Three pairs still share two Reserve keys. This is a hypothetical change to the analysis.'
        : 'All four calls request write access to Balance. Try ignoring that key. Which pairs remain?'}</p>
    </>
  )
}

function Comparison() {
  const [html, setHtml] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function compare(form?: HTMLFormElement) {
    setError('')
    setHtml('')
    setBusy(true)
    try {
      const files = form && new FormData(form)
      const { match, visual } = await import('./load.js')
      async function read(name: string) {
        const file = files?.get(name)
        if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
          throw new Error('Choose two nonempty JSON files up to 5 MiB each.')
        return JSON.parse(await file.text())
      }
      const inputs = form ? [await read('Before'), await read('After')] : [
        (await import('../../fixtures/captures/global-votes.json')).default,
        (await import('../../fixtures/captures/partitioned-votes.json')).default,
      ]
      setHtml(visual(match(inputs[0], inputs[1])))
    } catch (e) {
      setError(e instanceof SyntaxError ? 'Invalid JSON file.' :
        e instanceof Error ? e.message : 'Could not compare these workloads.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h2>Compare workloads</h2>
      {html ? (
        <>
          <button onClick={() => setHtml('')}>Choose other files</button>
          <iframe title="Conflict comparison" sandbox="" srcDoc={html} />
        </>
      ) : (
        <>
          <p>Choose two capture.json files with matching calls, or two synthetic workloads. Files stay on this device.</p>
          <form onSubmit={e => { e.preventDefault(); void compare(e.currentTarget) }}>
            {['Before', 'After'].map(name => (
              <label key={name}>{name}<input type="file" required name={name} accept=".json" disabled={busy} /></label>
            ))}
            <button className="get-file" disabled={busy}>Compare files</button>
          </form>
          <button disabled={busy} onClick={() => void compare()}>Try saved Testnet votes</button>
          {busy && <p role="status">Comparing…</p>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </>
  )
}

function Setup({ mcp }: { mcp: boolean }) {
  return (
    <>
      <small>@collide-official/cli · 0.1.0 · Node 24</small>
      <h2>{mcp ? 'Connect your coding agent' : 'Profile a contract'}</h2>
      {mcp ? (
        <>
          <h3>Remote · Streamable HTTP</h3>
          <p>Use a remote MCP client with the URL below. Public Testnet data only. If the service returns 503, use local setup.</p>
          <Snippet label="remote MCP URL" text="https://collide.rafliad.site/mcp" />
          <a href="/docs#remote">Remote tools, limits and privacy →</a>
          <h3>Local · stdio</h3>
          <p>Merge this entry into your local MCP client settings. npm downloads COLLIDE on first use.</p>
          <Snippet label="MCP configuration" text={JSON.stringify({
            mcpServers: { collide: { command: 'npx', args: ['--yes', '@collide-official/cli@0.1.0', 'mcp'] } },
          }, null, 2)} />
          <p>Restart your client, check for four tools and try this prompt.</p>
          <Snippet label="prompt" text="Use COLLIDE to compare the global and partitioned voting examples. Why did vote000 and vote001 stop colliding?" />
          <a href="/docs#mcp">MCP tool reference →</a>
        </>
      ) : (
        <>
          <p>Run COLLIDE from npm in your terminal. npm downloads the CLI and its dependencies on first use. The demo uses saved simulations.</p>
          <Snippet label="demo" text="npx --yes @collide-official/cli@0.1.0 demo" />
          <p>Append a contract ID after profile to discover its methods and generate calls. Without an ID, press Enter for four votes. Use public inputs only. Calls go to Stellar Testnet.</p>
          <Snippet label="profile" text="npx --yes @collide-official/cli@0.1.0 profile" />
          <p>Choose Compare for two workloads or Import JSON for one. Open <code>collide-profile/capture.json</code>.</p>
          <a className="get-file" download="collide-preview.tgz" href={archive}><Download />Download preview</a>
          <p>For the development preview, replace the package name and version with <code>./collide-preview.tgz</code> in the download folder.</p>
          <a href="/docs#profile">Profile another deployment →</a>
        </>
      )}
    </>
  )
}

export function GetStarted({ example }: { example: Model }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [path, choose] = useState<typeof paths[number]>('Demo')
  return (
    <>
      <button className="get-started" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Get started</button>
      {createPortal(<dialog className="start-panel" data-path={path} ref={dialog} aria-label="Get started">
        <div className="between">
          <div className="path-picker">
            {paths.map(item => <button key={item} aria-pressed={item === path} onClick={() => choose(item)}>{item}</button>)}
          </div>
          <button aria-label="Close setup" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        {path === 'Demo' ? <Demo example={example} /> : path === 'Compare' ? <Comparison /> : <Setup key={path} mcp={path === 'MCP'} />}
        <a href="/docs" style={{color: "#ffbd92"}}>Developer docs →</a>
        {' · '}<a href={new URL('../../THIRD-PARTY-NOTICES.txt', import.meta.url).href}>Licenses</a>
      </dialog>, document.body)}
    </>
  )
}
