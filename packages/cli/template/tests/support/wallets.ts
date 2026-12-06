import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { nip44 } from 'nostr-tools'
import { finalizeEvent, generateSecretKey, getPublicKey, type Event } from 'nostr-tools/pure'
import { bytesToHex } from 'nostr-tools/utils'
import { Relay, useWebSocketImplementation as setWebSocketImplementation } from 'nostr-tools/relay'
import { WebSocket } from 'undici'

/**
 * Claimant wallets for end-to-end tests, backed by the regtest payee node
 * (payee.sh), so every invoice they hand out is real and payable:
 * - a Lightning address server (LNURL-pay) on localhost;
 * - an NWC wallet service on the local relay.
 * Each can be told to misbehave the way a hostile wallet would.
 */

setWebSocketImplementation(WebSocket)

const payeeSh = () => {
  const v = process.env.PAYEE_SH
  if (!v) throw new Error('PAYEE_SH is required (source the regtest env.sh)')
  return v
}
export const payee = (...args: string[]) =>
  execFileSync(payeeSh(), args, { encoding: 'utf8' }).trim()

/** Per-name [min, max] sendable msat; any other name takes the default range. */
const SENDABLE_MSAT = new Map([
  ['tiny', [1000, 1_000_000]],
  ['subsat', [1, 999]],
])
const DEFAULT_SENDABLE_MSAT = [1000, 100_000_000_000]

export type Misbehave = 'none' | 'wrong_amount' | 'wrong_hash'

/** A reply the NWC wallet service sends back: a result, or an error. */
interface NwcReply {
  result_type: string
  result?: object
  error?: { code: string; message: string }
}

/** A Lightning address server. `name@127.0.0.1:<port>` pays the payee node. */
export async function lnurlServer(): Promise<{
  address: (name: string) => string
  misbehave: (m: Misbehave) => void
  close: () => void
}> {
  let mode: Misbehave = 'none'
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const host = req.headers.host!
    const name = url.pathname.split('/').pop()!
    const metadata = JSON.stringify([['text/plain', `Pay ${name} on the test wallet`]])
    res.setHeader('Content-Type', 'application/json')
    if (url.pathname.startsWith('/.well-known/lnurlp/')) {
      if (name === 'nobody') return res.writeHead(404).end('{}')
      // "tiny" takes at most 1,000 sats; "subsat" only 1-999 msat, no whole sat
      const [minSendable, maxSendable] = SENDABLE_MSAT.get(name) ?? DEFAULT_SENDABLE_MSAT
      return res.end(
        JSON.stringify({
          tag: 'payRequest',
          callback: `http://${host}/cb/${name}`,
          minSendable,
          maxSendable,
          metadata,
        }),
      )
    }
    if (url.pathname.startsWith('/cb/')) {
      const msat = Number(url.searchParams.get('amount'))
      const sats = Math.floor(msat / 1000) + (mode === 'wrong_amount' ? 1 : 0)
      const hash = createHash('sha256')
        .update(mode === 'wrong_hash' ? `${metadata} ` : metadata)
        .digest('hex')
      return res.end(JSON.stringify({ pr: payee('invoice', String(sats), hash), routes: [] }))
    }
    res.writeHead(404).end('{}')
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as { port: number }).port
  return {
    address: (name) => `${name}@127.0.0.1:${port}`,
    misbehave: (m) => {
      mode = m
    },
    close: () => server.close(),
  }
}

/** An NWC wallet service on the relay. `methods` is what each connection may do. */
export async function nwcWallet(
  relayUrl: string,
  methods: string[],
): Promise<{ uri: string; misbehave: (m: Misbehave) => void; close: () => void }> {
  const walletKey = generateSecretKey()
  const walletPubkey = getPublicKey(walletKey)
  const clientKey = generateSecretKey()
  const clientPubkey = getPublicKey(clientKey)
  const conversation = nip44.getConversationKey(walletKey, clientPubkey)
  let mode: Misbehave = 'none'

  const relay = await Relay.connect(relayUrl)
  await relay.publish(
    finalizeEvent(
      {
        kind: 13194,
        created_at: Math.floor(Date.now() / 1000),
        tags: [['encryption', 'nip44_v2']],
        content: methods.join(' '),
      },
      walletKey,
    ),
  )
  const answer = async (req: Event) => {
    if (req.pubkey !== clientPubkey) return
    const { method, params } = JSON.parse(nip44.decrypt(req.content, conversation))
    let body: NwcReply
    if (method === 'get_info') body = { result_type: 'get_info', result: { methods } }
    else if (method === 'make_invoice') {
      const sats = Math.floor(Number(params.amount) / 1000) + (mode === 'wrong_amount' ? 1 : 0)
      body = {
        result_type: 'make_invoice',
        result: {
          type: 'incoming',
          invoice: payee('invoice', String(sats)),
          amount: params.amount,
        },
      }
    } else body = { result_type: method, error: { code: 'NOT_IMPLEMENTED', message: 'not here' } }
    await relay.publish(
      finalizeEvent(
        {
          kind: 23195,
          created_at: Math.floor(Date.now() / 1000),
          tags: [
            ['p', clientPubkey],
            ['e', req.id],
          ],
          content: nip44.encrypt(JSON.stringify(body), conversation),
        },
        walletKey,
      ),
    )
  }
  const sub = relay.subscribe(
    [{ kinds: [23194], '#p': [walletPubkey], since: Math.floor(Date.now() / 1000) - 5 }],
    {
      onevent: (req) => {
        void answer(req)
      },
    },
  )

  return {
    uri: `nostr+walletconnect://${walletPubkey}?relay=${encodeURIComponent(relayUrl)}&secret=${bytesToHex(clientKey)}`,
    misbehave: (m) => {
      mode = m
    },
    close: () => {
      sub.close()
      relay.close()
    },
  }
}
