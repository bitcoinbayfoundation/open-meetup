import { permanentRedirect } from 'next/navigation'
import { requirePortal } from '@/lib/portal/enabled'

/** The claim form lives on the bounty page now; old links land on it. */
export default async function ClaimRedirect(props: { params: Promise<{ slug: string }> }) {
  requirePortal()
  const { slug } = await props.params
  permanentRedirect(`/bounties/${slug}#claim`)
}
