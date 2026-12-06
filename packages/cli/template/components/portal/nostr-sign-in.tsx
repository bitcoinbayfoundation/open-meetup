'use client'

import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { hasText } from '@/lib/text'
import type { ReactNode } from 'react'
import {
  DetectedExtension,
  GROUPS,
  SIGNERS,
  SignerRow,
  type SignerOption,
} from './nostr-signer-list'
import { signOut } from './nostr-signer'
import { useNostrSignIn, type View } from './use-nostr-sign-in'
import s from './explorer.module.css'
import config from '@/site.config'

export function SignOutButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() =>
        void signOut().then(() => {
          router.refresh()
        })
      }
      className="cursor-pointer font-mono text-[0.75rem] text-t-surface/55 hover:text-t-surface"
    >
      sign out
    </button>
  )
}

const TITLES: Record<View['kind'], string> = {
  popular: 'sign in with nostr',
  all: 'all supported signers',
  connect: 'scan to sign in',
  bunker: 'paste a bunker link',
  new: 'make a nostr key',
}

/** The clipboard, where the browser offers one (only on secure pages). */
const clipboard = (): Clipboard | undefined => navigator.clipboard

/**
 * "Sign in with nostr": a button that opens the signer picker in a modal.
 * Most used signers first, then all supported ones; the QR, the bunker link and
 * making a key all happen inside the modal. The remote-signer session lives
 * only in this tab; nothing about it reaches the server.
 */
export function SignInButton({
  label = 'sign in with nostr',
  intro,
  onSignedIn,
}: {
  label?: string
  intro?: string
  onSignedIn?: () => void
}) {
  const signIn = useNostrSignIn(onSignedIn)
  const { dialog, view, error } = signIn
  const lists: Lists = { hasExtension: signIn.hasExtension, onChoose: signIn.choose }
  const detected = signIn.hasExtension && <DetectedExtension onClick={signIn.signWithExtension} />

  return (
    <>
      <div className="flex flex-col items-start gap-3">
        {hasText(intro) && (
          <p className="font-mono text-sm leading-relaxed text-t-surface/70">{intro}</p>
        )}
        <button
          type="button"
          onClick={signIn.open}
          className="cursor-pointer bg-t-accent px-6 py-3 font-mono text-[0.84rem] font-semibold text-t-dark lowercase transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-t-surface"
        >
          {label}
        </button>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="nostr-sign-in-title"
        onClose={signIn.abort}
        onClick={(e) => {
          // a click on the backdrop (the dialog itself, outside its box) closes it
          if (e.target === e.currentTarget) signIn.close()
        }}
        // a centred box on a wide screen; on a phone a sheet from the bottom, at the thumb
        className={`${s.sheet} m-auto max-h-[min(640px,calc(100dvh-32px))] w-[min(440px,calc(100vw-32px))] overflow-y-auto border border-t-surface/15 bg-t-dark-alt p-0 text-t-surface shadow-[0_30px_90px_rgba(0,0,0,0.6)] backdrop:bg-t-dark/80 backdrop:backdrop-blur-sm max-sm:mb-0 max-sm:max-h-[88dvh] max-sm:w-full max-sm:max-w-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]`}
      >
        <SheetHeader view={view} onBack={signIn.go} onClose={signIn.close} />

        <div className="flex flex-col gap-2 px-5 py-4">
          {view.kind === 'popular' && (
            <PopularSigners
              detected={detected}
              lists={lists}
              onAll={() => signIn.go({ kind: 'all' })}
            />
          )}

          {view.kind === 'all' && <AllSigners detected={detected} lists={lists} />}

          {view.kind === 'connect' && signIn.connectUri !== '' && (
            <ConnectView
              uri={signIn.connectUri}
              via={view.via}
              busy={signIn.busy}
              onNewCode={() => signIn.startConnect(view.via)}
            />
          )}

          {view.kind === 'bunker' && (
            <BunkerView
              value={signIn.bunkerInput}
              onChange={signIn.setBunkerInput}
              busy={signIn.busy}
              onConnect={() => void signIn.signWithBunker()}
            />
          )}

          {view.kind === 'new' && <NewKeyView onHaveOne={() => signIn.startConnect('nsec.app')} />}

          {error !== '' && (
            <p role="alert" className="font-mono text-[0.78rem] text-t-accent-alt">
              {error}
            </p>
          )}
        </div>

        {(view.kind === 'popular' || view.kind === 'all') && (
          <div className="border-t border-t-surface/10 px-5 py-3 font-mono text-[0.75rem] text-t-surface/55">
            new to nostr?{' '}
            <button
              type="button"
              onClick={() => signIn.go({ kind: 'new' })}
              className="cursor-pointer text-t-highlight hover:text-t-surface"
            >
              make a key →
            </button>
          </div>
        )}
      </dialog>
    </>
  )
}

/** What every signer list needs: whether an extension is here, and what picking a signer does. */
interface Lists {
  hasExtension: boolean
  onChoose: (o: SignerOption) => void
}

function PopularSigners({
  detected,
  lists,
  onAll,
}: {
  detected: ReactNode
  lists: Lists
  onAll: () => void
}) {
  return (
    <>
      <p className="mb-1 font-mono text-[0.75rem] leading-relaxed text-t-surface/60">
        Your npub is who you are here: no account, no email. Pick where your key lives.
      </p>
      {detected}
      {SIGNERS.filter((o) => o.popular === true).map((o) => (
        <SignerRow key={o.id} o={o} {...lists} />
      ))}
      <button
        type="button"
        onClick={onAll}
        className="mt-1 w-full cursor-pointer border border-dashed border-t-surface/25 py-2.5 font-mono text-[0.78rem] text-t-surface/75 lowercase hover:border-t-surface/50 hover:text-t-surface"
      >
        all supported signers →
      </button>
    </>
  )
}

function AllSigners({ detected, lists }: { detected: ReactNode; lists: Lists }) {
  return GROUPS.map((g) => (
    <section key={g.method} className="mb-2 flex flex-col gap-2">
      <h3 className="font-mono text-[0.62rem] tracking-[0.12em] text-t-surface/45 uppercase">
        {g.title}
      </h3>
      {g.method === 'extension' && detected}
      {SIGNERS.filter((o) => o.method === g.method).map((o) => (
        <SignerRow key={o.id} o={o} {...lists} />
      ))}
    </section>
  ))
}

/** The modal's title row: back (except on the first list), the view's name, close. */
function SheetHeader({
  view,
  onBack,
  onClose,
}: {
  view: View
  onBack: (to: View) => void
  onClose: () => void
}) {
  return (
    <div className="flex items-center gap-3 border-b border-t-surface/10 px-5 py-4">
      {view.kind !== 'popular' && (
        <button
          type="button"
          onClick={() =>
            onBack({
              kind: view.kind === 'connect' || view.kind === 'bunker' ? view.from : 'popular',
            })
          }
          aria-label="Back"
          className="cursor-pointer font-mono text-t-surface/60 hover:text-t-surface"
        >
          ←
        </button>
      )}
      <h2
        id="nostr-sign-in-title"
        className="flex-1 font-mono text-[1.05rem] font-semibold tracking-[-0.01em] lowercase"
      >
        {TITLES[view.kind]}
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="cursor-pointer font-mono text-lg leading-none text-t-surface/60 hover:text-t-surface"
      >
        ×
      </button>
    </div>
  )
}

/** Nostr Connect: the QR to scan, or the link to open on this phone. */
function ConnectView({
  uri,
  via,
  busy,
  onNewCode,
}: {
  uri: string
  via: string
  busy: boolean
  onNewCode: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-1 text-center">
      <div className="bg-t-surface p-3">
        <QRCodeSVG
          value={uri}
          size={208}
          bgColor={config.theme.colors.surface}
          fgColor={config.theme.colors.dark}
        />
      </div>
      <p className="font-mono text-[0.78rem] text-t-surface/75">
        {busy ? `Waiting for ${via} to approve…` : `Scan with ${via}.`}
      </p>
      <a href={uri} className="font-mono text-[0.75rem] text-t-highlight hover:text-t-surface">
        on this phone? open {via} →
      </a>
      <button
        type="button"
        onClick={() => void clipboard()?.writeText(uri)}
        className="cursor-pointer font-mono text-[0.7rem] text-t-surface/50 hover:text-t-surface"
      >
        copy the nostrconnect:// link
      </button>
      {busy && (
        // The signer's "connected" can't reach a tab that was in the background; a new code starts over
        <button
          type="button"
          onClick={onNewCode}
          className="cursor-pointer font-mono text-[0.7rem] text-t-surface/50 hover:text-t-surface"
        >
          approved but still waiting? get a new code
        </button>
      )}
    </div>
  )
}

function BunkerView({
  value,
  onChange,
  busy,
  onConnect,
}: {
  value: string
  onChange: (value: string) => void
  busy: boolean
  onConnect: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[0.75rem] text-t-surface/60">
        Your signer app gives you a link that starts with bunker://.
      </p>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="bunker://…"
        className={s.field}
        spellCheck={false}
        autoComplete="off"
        autoFocus
        aria-label="Bunker link"
      />
      <button
        type="button"
        disabled={busy || value.trim() === ''}
        onClick={onConnect}
        className="cursor-pointer bg-t-accent px-5 py-2.5 font-mono text-[0.8rem] font-semibold text-t-dark lowercase disabled:opacity-50"
      >
        {busy ? 'waiting for your signer…' : 'connect'}
      </button>
    </div>
  )
}

function NewKeyView({ onHaveOne }: { onHaveOne: () => void }) {
  return (
    <div className="flex flex-col gap-3 font-mono text-[0.8rem] leading-relaxed text-t-surface/75">
      <p>
        A nostr key is a login you own. nsec.app makes one in a minute and keeps it for you, like a
        password manager.
      </p>
      <ol className="flex flex-col gap-1.5 text-[0.75rem] text-t-surface/65">
        <li>1. Make a key at nsec.app and save its backup.</li>
        <li>2. Come back here and pick nsec.app.</li>
      </ol>
      <div className="flex gap-2">
        <a
          href="https://nsec.app"
          target="_blank"
          rel="noreferrer"
          className="bg-t-accent px-4 py-2.5 text-[0.78rem] font-semibold text-t-dark lowercase"
        >
          open nsec.app ↗
        </a>
        <button
          type="button"
          onClick={onHaveOne}
          className="cursor-pointer border border-t-surface/25 px-4 py-2.5 text-[0.78rem] lowercase hover:border-t-surface/60"
        >
          I have one now
        </button>
      </div>
      <p className="text-[0.7rem] text-t-surface/50">
        Your claims and payouts follow the key. Keep its backup safe.
      </p>
    </div>
  )
}
