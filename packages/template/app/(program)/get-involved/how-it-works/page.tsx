import type { ReactNode } from 'react'
import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { EXTRA_FAQS, HOLD_DAYS, REVIEW_DAYS } from '@/lib/portal/config'
import { Box } from '@/components/portal/explorer-ui'
import { ProgramPage, ProgramSection, ProseRows } from '@/components/portal/program-ui'
import { RequestMeetupButton } from '@/components/portal/request-meetup-modal'
import { ButtonAnchor, ButtonLink } from '@/components/kit'
import { requirePortal } from '@/lib/portal/enabled'

export const metadata = genMetadata({
  title: `How Bounties Work | ${config.org.name}`,
  description: `How ${config.org.shortName} bounties work: get set up with a nostr key and a Lightning wallet, claim a bounty, send proof, and get paid in sats.`,
  path: '/get-involved/how-it-works',
})

/** Where to get each app. Primal is the one-app start: nostr sign-in and a wallet with a Lightning address. */
const PRIMAL = {
  ios: 'https://apps.apple.com/us/app/primal/id1673134518',
  android: 'https://play.google.com/store/apps/details?id=net.primal.android',
}

const STEPS = [
  ['Get set up', 'One app gives you a nostr key to sign in and a wallet for the sats.'],
  [
    'Claim a bounty',
    `Sign in, paste where your sats go, and it's held for you for ${HOLD_DAYS} days.`,
  ],
  [
    'Send proof',
    `Usually a photo, with your claim or from your claim page within the ${HOLD_DAYS} days.`,
  ],
  [
    'Get paid',
    `A Node Lead checks it within ${REVIEW_DAYS} days and the sats go straight to your wallet.`,
  ],
] as const

const FAQS: [string, ReactNode][] = [
  ['How long does checking take?', `Up to ${REVIEW_DAYS} days.`],
  [
    'Can I claim more than one bounty?',
    'Yes. One claim per bounty at a time, as many bounties as you want.',
  ],
  [
    "What if my wallet can't be paid?",
    'Your claim stays approved and owed. Change where your sats go on your claim page, and a Node Lead pays it again.',
  ],
  [
    'Who decides what gets a bounty?',
    <>
      Node Leads propose them and the organizers post them. Have an idea?{' '}
      <Link
        href="/get-involved/fund"
        className="text-t-highlight underline underline-offset-4 hover:text-t-accent"
      >
        Fund it and name it yourself
      </Link>
      .
    </>,
  ],
  ['Is this a job?', 'No. Bounties are awards for volunteer work.'],
  ...EXTRA_FAQS.map((f): [string, ReactNode] => [f.question, f.answer]),
]

const chip = (color: string, label: string) => (
  <span className="inline-flex items-center gap-2.5">
    <i className={`inline-block size-3 ${color}`} />
    {label}
  </span>
)

function Steps() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map(([title, body], i) => (
        <li key={title}>
          <Box className="!h-full !p-6">
            <p className="font-mono text-[0.85rem] font-semibold text-t-accent">0{i + 1}</p>
            <h2 className="mt-3 font-mono text-[1.2rem] font-semibold">{title}</h2>
            <p className="mt-2 font-sans text-[0.98rem] leading-relaxed text-t-surface/65">
              {body}
            </p>
          </Box>
        </li>
      ))}
    </ol>
  )
}

function PrimalCard() {
  return (
    <Box className="!border-t-[3px] !border-t-accent !p-6 sm:!p-8">
      <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="font-mono text-[0.75rem] font-semibold tracking-[0.12em] text-t-accent uppercase">
            Easiest
          </p>
          <h3 className="mt-2 font-mono text-[1.6rem] font-semibold tracking-[-0.02em]">Primal</h3>
          <p className="mt-3 max-w-[640px] font-sans text-[1.05rem] leading-relaxed text-t-surface/75">
            A nostr app with a bitcoin wallet built in. It&apos;s your sign-in and your wallet at
            once, and it gives you a Lightning address (you@primal.net) to paste when you claim.
          </p>
          <ol className="mt-5 grid gap-2.5 font-sans text-[1rem] text-t-surface/85">
            <li>
              <b className="mr-3 font-mono text-t-accent">1</b>Download Primal and create an
              account. That&apos;s your nostr key.
            </li>
            <li>
              <b className="mr-3 font-mono text-t-accent">2</b>Open the wallet and turn it on. Copy
              your Lightning address.
            </li>
            <li>
              <b className="mr-3 font-mono text-t-accent">3</b>Here, choose Sign in, pick Primal,
              and approve it in the app.
            </li>
          </ol>
        </div>
        <div className="grid gap-3">
          <ButtonAnchor
            href={PRIMAL.ios}
            target="_blank"
            rel="noopener noreferrer"
            variant="primary"
          >
            Get Primal for iPhone
          </ButtonAnchor>
          <ButtonAnchor
            href={PRIMAL.android}
            target="_blank"
            rel="noopener noreferrer"
            variant="primary"
          >
            Get Primal for Android
          </ButtonAnchor>
        </div>
      </div>
    </Box>
  )
}

function AppCard({
  name,
  kind,
  href,
  children,
}: {
  name: string
  kind: string
  href: string
  children: ReactNode
}) {
  return (
    <Box className="!p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-mono text-[1.15rem] font-semibold">{name}</h3>
          <p className="mt-1 font-mono text-[0.8rem] text-t-surface/55">{kind}</p>
        </div>
        <ButtonAnchor
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          variant="secondary"
          size="sm"
        >
          {`Get ${name}`}
        </ButtonAnchor>
      </div>
      <p className="mt-3 font-sans text-[0.98rem] leading-relaxed text-t-surface/70">{children}</p>
    </Box>
  )
}

function GetSetUp() {
  return (
    <ProgramSection id="get-set-up" title="get set up" aside="about five minutes">
      <PrimalCard />
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <AppCard name="Phoenix" kind="wallet · iPhone, Android" href="https://phoenix.acinq.co">
          A wallet where you hold your own keys. Paste its BOLT12 offer (lno1…) as where your sats
          go. The first payment in costs a one-time setup fee.
        </AppCard>
        <AppCard name="Alby" kind="sign-in · desktop browser" href="https://getalby.com">
          A browser extension that signs you in with nostr on a computer. Pair it with any wallet
          above for the sats.
        </AppCard>
      </div>
      <p className="mt-4 font-sans text-[0.95rem] text-t-surface/55">
        Any wallet with a Lightning address works, as does a receive-only NWC connection. Stuck? Ask
        at a meetup and someone will set you up.
      </p>
    </ProgramSection>
  )
}

function ReadingTheChain() {
  return (
    <ProgramSection title="reading the chain" aside="the blocks across the top of the board">
      <ProseRows
        rows={[
          [
            chip('bg-[color-mix(in_srgb,var(--theme-surface)_13%,var(--theme-primary))]', 'open'),
            'Anyone can claim it.',
          ],
          [
            chip('bg-t-accent', 'held'),
            `Someone claimed it and has ${HOLD_DAYS} days to send proof.`,
          ],
          [chip('bg-t-warm', 'in review'), 'Proof is in. A Node Lead is checking it.'],
          [
            chip('bg-t-highlight', 'paid'),
            'Sats sent. It becomes a numbered block, and its flow shows where the sats came from.',
          ],
        ]}
      />
    </ProgramSection>
  )
}

function Rules() {
  return (
    <ProgramSection title="the rules">
      <ProseRows
        rows={[
          [
            'one at a time',
            'One open claim per bounty. Claim as many different bounties as you like.',
          ],
          [
            'merchants',
            'A merchant counts once per bounty: once ever, or once a quarter on bounties that say so.',
          ],
          ['questions', `If a Node Lead asks you something, you have ${HOLD_DAYS} days to answer.`],
          ['not a job', 'Bounties are awards for volunteer work.'],
        ]}
      />
    </ProgramSection>
  )
}

function Questions() {
  return (
    <ProgramSection title="questions">
      <Box className="!px-6 sm:!px-8">
        {FAQS.map(([q, a]) => (
          <details key={q} className="group border-t border-t-surface/[0.08] first:border-t-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-mono text-[0.98rem] hover:text-t-accent">
              {q}
              <span
                aria-hidden
                className="text-[1.3rem] text-t-accent transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="pb-5 font-sans text-[1rem] leading-relaxed text-t-surface/75">{a}</p>
          </details>
        ))}
      </Box>
    </ProgramSection>
  )
}

function NotReady() {
  return (
    <ProgramSection title="not ready for a bounty?">
      <div className="grid gap-4 md:grid-cols-2">
        <Box className="!p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="font-sans text-[1rem] text-t-surface/70">
              <b className="mb-1 block font-mono text-[1.05rem] text-t-surface">Volunteer</b>
              Help at an event and meet the people doing the work.
            </p>
            <ButtonLink href="/volunteer" variant="secondary" size="sm">
              Volunteer
            </ButtonLink>
          </div>
        </Box>
        <Box className="!p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="font-sans text-[1rem] text-t-surface/70">
              <b className="mb-1 block font-mono text-[1.05rem] text-t-surface">Request a meetup</b>
              Tell us where, and a Node Lead will try to make it happen.
            </p>
            <RequestMeetupButton />
          </div>
        </Box>
      </div>
    </ProgramSection>
  )
}

export default function HowItWorksPage() {
  requirePortal()
  return (
    <ProgramPage title="how it works" aside="awards for volunteer work, paid in sats">
      <Steps />
      <GetSetUp />
      <ReadingTheChain />
      <Rules />
      <Questions />
      <NotReady />
    </ProgramPage>
  )
}
