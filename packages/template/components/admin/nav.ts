import {
  BookOpenIcon,
  CalendarDaysIcon,
  CalendarSyncIcon,
  CoinsIcon,
  FileTextIcon,
  HandHeartIcon,
  ImageIcon,
  InboxIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LibraryBigIcon,
  MailIcon,
  MailOpenIcon,
  PackageIcon,
  ScrollTextIcon,
  StethoscopeIcon,
  StoreIcon,
  UsersIcon,
  ZapIcon,
  type LucideIcon,
} from 'lucide-react'
import config from '@/site.config'

export interface AdminNavItem {
  title: string
  url: string
  icon: LucideIcon
  /** Shown only to users with the `admin` role. */
  adminOnly?: boolean
}

export interface AdminNavGroup {
  label: string
  items: AdminNavItem[]
}

/** The items, when their feature is on in site.config; none otherwise. */
function when(on: boolean, ...items: AdminNavItem[]): AdminNavItem[] {
  return on ? items : []
}

const groups: AdminNavGroup[] = [
  {
    label: 'overview',
    items: [{ title: 'dashboard', url: '/admin', icon: LayoutDashboardIcon }],
  },
  {
    label: 'content',
    items: [
      { title: 'posts', url: '/admin/posts', icon: FileTextIcon },
      { title: 'events', url: '/admin/events', icon: CalendarDaysIcon },
      { title: 'resources', url: '/admin/resources', icon: BookOpenIcon },
      { title: 'media', url: '/admin/media', icon: ImageIcon },
    ],
  },
  {
    label: 'community',
    items: [
      { title: 'messages', url: '/admin/messages', icon: InboxIcon },
      ...when(
        config.portal?.enabled === true,
        { title: 'bounties', url: '/admin/bounties', icon: CoinsIcon },
        { title: 'ledger', url: '/admin/bounties/ledger', icon: ScrollTextIcon },
        { title: 'volunteers', url: '/admin/volunteers', icon: HandHeartIcon },
      ),
      { title: 'newsletters', url: '/admin/newsletters', icon: MailIcon },
      { title: 'emails', url: '/admin/emails', icon: MailOpenIcon },
    ],
  },
  {
    label: 'commerce',
    items: [
      ...when(
        config.store?.enabled === true,
        { title: 'store', url: '/admin/store', icon: StoreIcon },
        { title: 'orders', url: '/admin/store/orders', icon: PackageIcon },
      ),
      ...when(config.donations.enabled, {
        title: 'zaprite',
        url: '/admin/zaprite',
        icon: ZapIcon,
      }),
    ],
  },
  {
    label: 'system',
    items: [
      { title: 'users', url: '/admin/users', icon: UsersIcon, adminOnly: true },
      { title: 'agent keys', url: '/admin/agent-keys', icon: KeyRoundIcon },
      ...when(config.meetup !== undefined, {
        title: 'meetup',
        url: '/admin/meetup',
        icon: CalendarSyncIcon,
      }),
    ],
  },
  {
    label: 'help',
    items: [
      { title: 'doctor', url: '/admin/doctor', icon: StethoscopeIcon },
      { title: 'docs', url: '/docs', icon: LibraryBigIcon },
    ],
  },
]

/**
 * Every admin destination this site has turned on. The sidebar and the header
 * title both read from here.
 */
export const ADMIN_NAV: AdminNavGroup[] = groups.filter((g) => g.items.length > 0)

function isUnder(pathname: string, url: string): boolean {
  if (url === '/admin') return pathname === '/admin'
  return pathname === url || pathname.startsWith(`${url}/`)
}

/** The most specific item the path is under: /admin/store/orders is "orders", not "store". */
export function activeNavItem(pathname: string): AdminNavItem | undefined {
  return ADMIN_NAV.flatMap((g) => g.items)
    .filter((item) => isUnder(pathname, item.url))
    .reduce<AdminNavItem | undefined>(
      (best, item) => (best === undefined || item.url.length > best.url.length ? item : best),
      undefined,
    )
}
