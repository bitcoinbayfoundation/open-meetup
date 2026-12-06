import type { ReactNode } from 'react'
import { getExplorer } from '@/lib/portal/explorer'
import { requirePortal } from '@/lib/portal/enabled'
import { ExplorerTop } from '@/components/portal/explorer-ui'
import { ExplorerTabs } from '@/components/portal/explorer-tabs'

export const revalidate = 30

/**
 * Every explorer page shares the chain at the top. As a layout it stays
 * mounted across navigation, like mempool.space's blocks strip: the pointer
 * moves to the page's block instead of the strip reloading.
 */
export default async function ExplorerLayout({ children }: { children: ReactNode }) {
  requirePortal()
  const explorer = await getExplorer()
  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      <ExplorerTop explorer={explorer} />
      {children}
      <ExplorerTabs />
    </main>
  )
}
