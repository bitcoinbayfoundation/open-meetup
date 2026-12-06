import { cookies } from 'next/headers'
import { AppSidebar } from '@/components/admin/app-sidebar'
import { SiteHeader } from '@/components/admin/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { hasAdminRole } from '@/lib/require-admin'

/** The signed-in admin frame: sidebar, header, page. Each admin layout checks access, then renders this. */
export async function AdminShell({
  user,
  children,
}: {
  user: { name: string; email: string; role?: string | null }
  children: React.ReactNode
}) {
  const sidebarOpen = (await cookies()).get('sidebar_state')?.value !== 'false'

  return (
    <TooltipProvider>
      <SidebarProvider
        defaultOpen={sidebarOpen}
        style={{
          '--sidebar-width': 'calc(var(--spacing) * 64)',
          '--header-height': 'calc(var(--spacing) * 12)',
        }}
      >
        <AppSidebar
          variant="inset"
          user={{ name: user.name, email: user.email }}
          canManageUsers={hasAdminRole(user.role)}
        />
        <SidebarInset>
          <SiteHeader />
          <div className="@container/main flex flex-1 flex-col">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
