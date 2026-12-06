import fs from 'node:fs'
import path from 'node:path'
import DocsClient, { type DocGroup } from './docs-client'

function loadDoc(slug: string, title: string) {
  const filePath = path.join(process.cwd(), 'content/docs', `${slug}.md`)
  const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : ''
  return { slug, title, content }
}

/** Every guide, in display order. The doctor and admin pages link here with ?tab=<slug>. */
const GROUPS: DocGroup[] = [
  {
    label: null,
    tabs: [
      loadDoc('getting-started', 'Getting Started'),
      loadDoc('content-guide', 'Content'),
      loadDoc('customization', 'Customization'),
      loadDoc('config-reference', 'Config Reference'),
    ],
  },
  {
    label: 'integrations',
    tabs: [
      loadDoc('vercel', 'Vercel'),
      loadDoc('resend', 'Resend'),
      loadDoc('telegram', 'Notifications'),
      loadDoc('meetup', 'Meetup'),
      loadDoc('google-maps', 'Google Maps'),
      loadDoc('analytics', 'Analytics'),
    ],
  },
  {
    label: 'payments',
    tabs: [
      loadDoc('zaprite', 'Zaprite'),
      loadDoc('store', 'Store'),
      loadDoc('lightning', 'Lightning'),
      loadDoc('square', 'Square'),
    ],
  },
  { label: 'programs', tabs: [loadDoc('portal', 'Get Involved')] },
]

export default async function DocsPage({ searchParams }: PageProps<'/docs'>) {
  const { tab } = await searchParams
  const slugs = GROUPS.flatMap((g) => g.tabs.map((t) => t.slug))
  const initialSlug = typeof tab === 'string' && slugs.includes(tab) ? tab : slugs[0]
  return <DocsClient groups={GROUPS} initialSlug={initialSlug} />
}
