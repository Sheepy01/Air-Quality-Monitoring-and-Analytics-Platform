import { Activity, Download, Globe, HeartPulse, LayoutDashboard, Wind } from 'lucide-react'
import type { NavigationItem } from '../types'

export interface NavGroup {
  label: string
  items: NavigationItem[]
}

/** Single source for the sidebar, breadcrumbs and footer links */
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
    items: [{ name: 'Export Data', href: '/export', icon: Download, description: 'Download filtered CSV' }],
  },
]

export function findNav(pathname: string): { group: NavGroup; item: NavigationItem } | null {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    if (item) return { group, item }
  }
  return null
}
