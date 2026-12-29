import { useEffect, useRef, useState } from 'react'
import { sequence } from '../stellar/sequence.js'
import type { Model } from './model.js'

const initial = new URLSearchParams(location.search).get('ledger')

export function useLedger(example: Model) {
  const [data, setData] = useState<{ model: Model | null; live: boolean; revision: number }>({
    model: initial === null ? example : null,
    live: false,
    revision: 0,
  })
  const [field, setField] = useState(initial ?? '')
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState<{ message: string; retry?: () => void }>()
  const active = useRef<AbortController | null>(null)

  function apply(model: Model, live = false) {
    active.current?.abort()
    setBusy('')
    setProblem(undefined)
    setData((old) => ({ model, live, revision: old.revision + 1 }))
    const query = live
      ? '?ledger=' + model.batch.ledger
      : model === example
        ? '?example=' + example.batch.ledger
        : ''
    history.replaceState(null, '', '/' + query + location.hash)
  }

  async function request(input?: string) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    setProblem(undefined)
    setBusy(input === undefined ? 'Finding the latest ledger…' : 'Loading ledger ' + input + '…')
    try {
      const number = input === undefined ? undefined : sequence(input)
      const path = number === undefined ? 'latest' : 'ledger?sequence=' + number
      const response = await fetch('/api/testnet/' + path, { signal, redirect: 'error' })
      const result = await response.json()
      if (signal.aborted) return
      if (!response.ok) {
        const error = result.error
        setProblem({
          message: error.code + ' · ' + error.message,
          ...(error.retryable && { retry: () => request(input) }),
        })
      } else if (number === undefined) {
        setField(String(sequence(String(result.sequence))))
      } else {
        if (result.ledger !== number || result.network !== 'testnet')
          throw new Error('INCOMPLETE · Unexpected ledger.')
        const { load } = await import('./load.js')
        if (!signal.aborted) apply(load(result), true)
      }
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof TypeError || !navigator.onLine)
        setProblem({
          message: 'Offline or local API unavailable. Check your connection.',
          retry: () => request(input),
        })
      else setProblem({ message: error instanceof Error ? error.message : 'Invalid response.' })
    } finally {
      if (!signal.aborted) setBusy('')
    }
  }

  useEffect(() => {
    if (initial !== null) void request(initial)
    return () => active.current?.abort()
  }, [])

  function edit(value: string) {
    active.current?.abort()
    setBusy('')
    setProblem(undefined)
    setField(value)
  }
  return { ...data, field, edit, busy, problem, request, apply }
}
