import { AdminShell } from '@/components/admin/admin-shell'
import { requireAdmin } from '@/lib/require-admin'

/**
 * Staff pages. Sign-in and 2FA pages sit outside this group and get no shell.
 * The loading boundary here streams these pages (and lets them prefetch), so
 * a page can't answer with an HTTP redirect after this layout lets it in.
 * Pages that need a stricter role than staff live in (admin-only) instead.
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin()
  return <AdminShell user={session.user}>{children}</AdminShell>
}
