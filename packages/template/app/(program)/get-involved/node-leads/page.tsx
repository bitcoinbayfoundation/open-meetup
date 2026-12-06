import type { ReactNode } from 'react'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { NODE_LEAD_BUDGET_SATS, PROGRAM_TRACKS, formatSats } from '@/lib/portal/config'
import { Box } from '@/components/portal/explorer-ui'
import { ProgramPage, ProgramSection, ProseRows } from '@/components/portal/program-ui'
import { ButtonAnchor } from '@/components/kit'
import { requirePortal } from '@/lib/portal/enabled'

const BUDGET =
  NODE_LEAD_BUDGET_SATS !== null
    ? `, and spend ${formatSats(NODE_LEAD_BUDGET_SATS)} sats a quarter on the mission`
    : ''

export const metadata = genMetadata({
  title: `Node Leads | ${config.org.name}`,
  description: `Node Leads run a ${config.org.shortName} track: they organize its volunteers, verify its claims${BUDGET}.`,
  path: '/get-involved/node-leads',
})

const ASK = `mailto:${config.contact.email}?subject=${encodeURIComponent('Node Lead')}`

function budgetRow(): [ReactNode, ReactNode][] {
  if (NODE_LEAD_BUDGET_SATS === null) return []
  return [
    [
      'budget',
      <>
        <b className="font-mono text-t-accent">{formatSats(NODE_LEAD_BUDGET_SATS)} sats</b> a
        quarter, to spend on the mission.
      </>,
    ],
  ]
}

export default function NodeLeadsPage() {
  requirePortal()
  const needed = PROGRAM_TRACKS.filter((t) => t.lead === null)
  return (
    <ProgramPage
      title="node leads"
      aside={`${needed.length} track${needed.length === 1 ? ' needs' : 's need'} a lead`}
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROGRAM_TRACKS.map((t) => (
          <li key={t.id}>
            <Box
              className={`!h-full !border-t-[3px] !p-6 ${t.lead === null ? '!border-t-accent' : '!border-t-primary'}`}
            >
              <p
                className={`font-mono text-[0.72rem] font-semibold tracking-[0.1em] uppercase ${t.lead === null ? 'text-t-accent' : 'text-t-surface/55'}`}
              >
                {t.lead === null ? 'needs a lead' : `led by ${t.lead}`}
              </p>
              <h2 className="mt-3 font-mono text-[1.3rem] font-semibold">{t.label}</h2>
              <p className="mt-2 font-sans text-[0.95rem] leading-relaxed text-t-surface/65">
                {t.blurb}
              </p>
            </Box>
          </li>
        ))}
      </ul>

      <ProgramSection title="the role">
        <ProseRows
          rows={[
            [
              'what you do',
              "Run a track: find its volunteers, help them pick bounties, and check their proof before they're paid.",
            ],
            ...budgetRow(),
            ['how you get in', 'Five paid bounties, or run something that happens every month.'],
            [
              'who to ask',
              `${config.contact.email}, with the track you want and what you've done so far.`,
            ],
          ]}
        />
      </ProgramSection>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="font-sans text-[1.02rem] text-t-surface/65">
          Have the work behind you, or something running already?
        </p>
        <ButtonAnchor href={ASK} variant="primary">
          Ask about becoming a Node Lead
        </ButtonAnchor>
      </div>
    </ProgramPage>
  )
}
