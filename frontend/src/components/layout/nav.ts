import { Activity, Database, Download, Globe, HeartPulse, LayoutDashboard, UserCog, Users, Wind } from 'lucide-react'
import type { NavigationItem } from '../types'
import type { SessionUser } from '@/store/authStore'

export interface NavGroup {
  label: string
  items: NavigationItem[]
}

/**
 * Single source for the sidebar, breadcrumbs and footer links. Items carry the
 * capability they need; the server enforces the same rule on the API itself.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Analytics',
    items: [
      { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, description: 'Headline indicators' },
      { name: 'AQI Analytics', href: '/aqi', icon: Activity, description: 'Trends, seasons & heatmaps' },
      { name: 'Pollutants', href: '/pollutants', icon: Wind, description: 'Concentrations & correlation' },
      { name: 'Health & Exposure', href: '/health', icon: HeartPulse, description: 'Days above safe limits' },
      { name: 'Map View', href: '/map', icon: Globe, description: 'Locations & hotspots' },
    ],
  },
  {
    label: 'Data',
    items: [
      { name: 'Export Data', href: '/export', icon: Download, description: 'Download filtered CSV', capability: 'export_data' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { name: 'User management', href: '/users', icon: Users, description: 'Accounts & access levels', capability: 'manage_users' },
      { name: 'Data administration', href: '/admin/', icon: Database, description: 'Datasets & stations', capability: 'admin_site', external: true },
    ],
  },
  {
    label: 'Account',
    items: [{ name: 'Your account', href: '/account', icon: UserCog, description: 'Profile & password', hidden: true }],
  },
]

/** The groups and items this user may see, empty groups dropped. */
export function visibleNav(user: SessionUser | null): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.hidden && (!item.capability || Boolean(user?.permissions[item.capability]))),
  })).filter((group) => group.items.length > 0)
}

export function findNav(pathname: string): { group: NavGroup; item: NavigationItem } | null {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => !i.external && (pathname === i.href || pathname.startsWith(`${i.href}/`)))
    if (item) return { group, item }
  }
  return null
}
