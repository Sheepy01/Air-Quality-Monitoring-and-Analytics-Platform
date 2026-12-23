import React from 'react';
import { NavLink } from 'react-router-dom';
import { Activity, Download, Globe, HeartPulse, LayoutDashboard, Wind, X } from 'lucide-react';
import { SidebarProps, NavigationItem } from '../types';
import { BrandMark } from './BrandMark';
import { useMeta } from '@/lib/analytics/hooks';

const navigation: NavigationItem[] = [
  { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, description: 'Headline indicators' },
  { name: 'AQI Analytics', href: '/aqi', icon: Activity, description: 'Trends, seasons & heatmaps' },
  { name: 'Pollutants', href: '/pollutants', icon: Wind, description: 'Concentrations & correlation' },
  { name: 'Health & Exposure', href: '/health', icon: HeartPulse, description: 'Days above safe limits' },
  { name: 'Map View', href: '/map', icon: Globe, description: 'Locations & hotspots' },
];

const dataNavigation: NavigationItem[] = [
  { name: 'Export Data', href: '/export', icon: Download, description: 'Download filtered CSV' },
];

function DataNote() {
  const { data } = useMeta();
  const years = data?.years ?? [];
  const span = years.length ? (years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : `${years[0]}`) : '';
  return (
    <>
      Data: daily means from {data ? `${data.totals.stations} ` : ''}continuous ambient monitoring stations (BSPCB, MPCB)
      {span ? `, ${span}` : ''}. Historical, not real-time.
    </>
  );
}

const NavItem = ({ item, onNavigate }: { item: NavigationItem; onNavigate: () => void }) => (
  <NavLink
    to={item.href}
    onClick={onNavigate}
    className={({ isActive }) =>
      `group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors ${
        isActive
          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100'
          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
      }`
    }
  >
    {({ isActive }) => (
      <>
        <item.icon
          className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
            isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-200'
          }`}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-tight">{item.name}</p>
          <p className={`mt-0.5 text-xs ${isActive ? 'text-emerald-700/80 dark:text-emerald-300/70' : 'text-neutral-400'}`}>
            {item.description}
          </p>
        </div>
      </>
    )}
  </NavLink>
);

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => (
  <>
    {/* Mobile overlay */}
    {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden />}

    <aside
      className={`fixed left-0 top-0 z-40 h-screen transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
      aria-label="Main navigation"
    >
      <div className="flex h-full w-64 flex-col overflow-y-auto border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 px-4 dark:border-neutral-800">
          <NavLink to="/" className="flex items-center gap-2.5" onClick={onClose}>
            <BrandMark className="h-8 w-8" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-neutral-900 dark:text-white">Bihar Air Quality</span>
              <span className="block text-[11px] text-neutral-500">Research & Analytics</span>
            </span>
          </NavLink>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-neutral-100 lg:hidden dark:hover:bg-neutral-800" aria-label="Close menu">
            <X className="h-5 w-5 text-neutral-500" />
          </button>
        </div>

        <div className="flex-1 space-y-6 p-3">
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Analytics</p>
            <nav className="space-y-0.5">
              {navigation.map((item) => (
                <NavItem key={item.href} item={item} onNavigate={onClose} />
              ))}
            </nav>
          </div>
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Data</p>
            <nav className="space-y-0.5">
              {dataNavigation.map((item) => (
                <NavItem key={item.href} item={item} onNavigate={onClose} />
              ))}
            </nav>
          </div>
        </div>

        <div className="border-t border-neutral-200 p-4 text-[11px] leading-relaxed text-neutral-500 dark:border-neutral-800">
          <DataNote />
        </div>
      </div>
    </aside>
  </>
);

export default Sidebar;
