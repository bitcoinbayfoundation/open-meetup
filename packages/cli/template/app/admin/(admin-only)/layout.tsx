import { AdminShell } from '@/components/admin/admin-shell'
import { requireUserAdmin } from '@/lib/require-admin'

/**
 * Pages for the admin role only. No loading boundary here: the role check has
 * to finish before anything streams, so a staff member without the role gets
 * an HTTP redirect, not a page that redirects after it starts.
 */
export default async function AdminOnlyLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUserAdmin()
  return <AdminShell user={session.user}>{children}</AdminShell>
}
