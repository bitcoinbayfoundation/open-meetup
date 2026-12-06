import { useEffect, useRef, useState, type RefObject } from 'react'
import { useRouter } from 'next/navigation'
import { generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import { BunkerSigner, createNostrConnectURI, parseBunkerInput } from 'nostr-tools/nip46'
import type { SimplePool } from 'nostr-tools/pool'
import type { Signer } from 'nostr-tools/signer'
import config from '@/site.config'
import { NOSTR_CONNECT_RELAYS } from '@/lib/portal/config'
import type { SignerOption } from './nostr-signer-list'
import { REMOTE_TIMEOUT_MS, hex, remotePool, signInWith } from './nostr-signer'

type List = 'popular' | 'all'
/** The QR and bunker views remember which list they came from, for "back". */
export type View =
  | { kind: List }
  | { kind: 'connect'; via: string; from: List }
  | { kind: 'bunker'; from: List }
  | { kind: 'new' }

/**
 * One sign-in attempt at a time. Each owns its abort signal and its relay
 * pool, so a new attempt, "back" or closing the modal ends it and closes its
 * sockets.
 */
function useSignInAttempt(
  dialog: RefObject<HTMLDialogElement | null>,
  onSignedIn: (() => void) | undefined,
) {
  const router = useRouter()
  const abort = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Leaving the page ends the attempt in flight
  useEffect(() => () => abort.current?.abort(), [])

  async function run(work: (signal: AbortSignal, pool: SimplePool) => Promise<Signer>) {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    const pool = remotePool()
    // Closing the sockets ends every wait on them now, not at the signer's timeout
    controller.signal.addEventListener('abort', () => pool.destroy(), { once: true })
    setBusy(true)
    setError('')
    let signer: Signer | null = null
    try {
      signer = await work(controller.signal, pool)
      await signInWith(signer, controller.signal)
      dialog.current?.close()
      if (onSignedIn) onSignedIn()
      else router.refresh()
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.')
    } finally {
      if (signer instanceof BunkerSigner) await signer.close().catch(() => {})
      pool.destroy()
      if (abort.current === controller) setBusy(false)
    }
  }

  return { abort, busy, error, setError, run }
}

/**
 * The sign-in modal's state: which view is up, the signer being asked, and
 * what went wrong. The remote-signer session lives only in this tab.
 */
export function useNostrSignIn(onSignedIn: (() => void) | undefined) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { abort, busy, error, setError, run } = useSignInAttempt(dialog, onSignedIn)
  const [view, setView] = useState<View>({ kind: 'popular' })
  const [hasExtension, setHasExtension] = useState(false)
  const [connectUri, setConnectUri] = useState('')
  const [bunkerInput, setBunkerInput] = useState('')

  useEffect(() => {
    // Extensions inject window.nostr after load
    const check = () => setHasExtension(Boolean(window.nostr))
    check()
    const t = setTimeout(check, 600)
    return () => clearTimeout(t)
  }, [])

  function open() {
    setView({ kind: 'popular' })
    setError('')
    setHasExtension(Boolean(window.nostr))
    dialog.current?.showModal()
  }

  function close() {
    abort.current?.abort()
    dialog.current?.close()
  }

  function go(next: View) {
    abort.current?.abort()
    setError('')
    setView(next)
  }

  function signWithExtension() {
    void run(async () => {
      // detected when the row was drawn; an extension that has gone since can't sign
      if (!window.nostr) throw new Error('Your browser extension is gone. Reload and try again.')
      return window.nostr
    })
  }

  /** the list on screen now, so a step opened from it comes back to it */
  const from: List = view.kind === 'all' ? 'all' : 'popular'

  function startConnect(via: string) {
    const clientKey = generateSecretKey()
    const uri = createNostrConnectURI({
      clientPubkey: getPublicKey(clientKey),
      relays: [...NOSTR_CONNECT_RELAYS],
      secret: hex(crypto.getRandomValues(new Uint8Array(16))),
      perms: ['sign_event:27235'],
      name: config.org.shortName,
      url: window.location.origin,
    })
    setConnectUri(uri)
    setError('')
    setView({ kind: 'connect', via, from })
    void run((signal, pool) =>
      BunkerSigner.fromURI(clientKey, uri, { pool, timeout: REMOTE_TIMEOUT_MS }, signal),
    )
  }

  async function signWithBunker() {
    const pointer = await parseBunkerInput(bunkerInput.trim())
    if (!pointer) {
      setError("That isn't a bunker:// link.")
      return
    }
    await run(async (_signal, pool) => {
      const signer = BunkerSigner.fromBunker(generateSecretKey(), pointer, {
        pool,
        timeout: REMOTE_TIMEOUT_MS,
      })
      await signer.connect()
      return signer
    })
  }

  function choose(o: SignerOption) {
    if (o.method === 'extension') return hasExtension ? signWithExtension() : undefined
    if (o.method === 'bunker') return go({ kind: 'bunker', from })
    startConnect(o.name)
  }

  return {
    dialog,
    view,
    busy,
    error,
    hasExtension,
    connectUri,
    bunkerInput,
    setBunkerInput,
    open,
    close,
    go,
    abort: () => abort.current?.abort(),
    signWithExtension,
    startConnect,
    signWithBunker,
    choose,
  }
}
