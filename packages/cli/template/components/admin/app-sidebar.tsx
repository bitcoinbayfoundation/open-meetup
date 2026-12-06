'use client'

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeftIcon } from 'lucide-react'
import config from '@/site.config'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { ADMIN_NAV } from './nav'
import { NavMain } from './nav-main'
import { NavSecondary } from './nav-secondary'
import { NavUser } from './nav-user'

const secondary = [{ title: 'back to site', url: '/', icon: <ArrowLeftIcon /> }]

export function AppSidebar({
  user,
  canManageUsers,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: { name: string; email: string }
  canManageUsers: boolean
}) {
  const groups = ADMIN_NAV.map(({ label, items }) => ({
    label,
    items: items.filter((item) => item.adminOnly !== true || canManageUsers),
  })).filter((group) => group.items.length > 0)

  return (
    <Sidebar collapsible="offcanvas" className="font-mono lowercase" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={<Link href="/admin" />}
            >
              <Image src="/brand/logo.svg" alt="" width={20} height={20} />
              <span className="truncate text-base font-semibold normal-case">
                {config.org.shortName}
              </span>
              <span className="text-xs text-sidebar-foreground/50">/ admin</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain groups={groups} />
        <NavSecondary items={secondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
