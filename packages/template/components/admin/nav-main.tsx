'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { InboxIcon, SquarePenIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { activeNavItem, type AdminNavGroup } from './nav'

export function NavMain({ groups }: { groups: AdminNavGroup[] }) {
  const active = activeNavItem(usePathname())?.url
  // On phones the sidebar is a sheet: close it once a link is picked.
  const { setOpenMobile } = useSidebar()
  const close = () => setOpenMobile(false)

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center gap-2">
              <SidebarMenuButton
                tooltip="new post"
                render={<Link href="/admin/posts/new" onClick={close} />}
                className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
              >
                <SquarePenIcon />
                <span>new post</span>
              </SidebarMenuButton>
              <Button
                size="icon"
                className="size-8 group-data-[collapsible=icon]:opacity-0"
                variant="outline"
                nativeButton={false}
                render={<Link href="/admin/messages" onClick={close} />}
              >
                <InboxIcon />
                <span className="sr-only">messages</span>
              </Button>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    isActive={item.url === active}
                    render={<Link href={item.url} onClick={close} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  )
}
