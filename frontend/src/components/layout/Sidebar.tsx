import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { SidebarProps, NavigationItem } from '../types';
import { BrandMark } from './BrandMark';
import { visibleNav } from './nav';
import { useMeta } from '@/lib/analytics/hooks';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import { EASE, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';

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

const IDLE_ITEM =
  'text-neutral-600 hover:bg-neutral-100/80 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.04] dark:hover:text-neutral-100';
const ITEM_BASE =
  'group relative z-[1] flex items-start gap-3 rounded-xl px-3 py-2.5 outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-forest-500';

/** Django-served pages (data administration) leave the SPA, in a new tab */
const ExternalNavItem = ({ item, collapsed }: { item: NavigationItem; collapsed: boolean }) => (
  <a
    href={item.href}
    target="_blank"
    rel="noopener"
    data-nav-item
    title={collapsed ? `${item.name} (opens in a new tab)` : undefined}
    className={cn(ITEM_BASE, IDLE_ITEM, collapsed && 'lg:justify-center lg:px-0')}
  >
    <item.icon
      className="mt-0.5 h-[18px] w-[18px] shrink-0 text-neutral-400 transition-colors duration-fast group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300"
      aria-hidden
    />
    <div className={cn('min-w-0 flex-1', collapsed && 'lg:sr-only')}>
      <p className="flex items-center gap-1 text-sm font-medium leading-tight">
        {item.name}
        <ArrowUpRight className="h-3.5 w-3.5 text-neutral-400" aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </p>
      <p className="mt-0.5 truncate text-xs text-neutral-400 dark:text-neutral-500">{item.description}</p>
    </div>
  </a>
);

const NavItem = ({ item, collapsed, onNavigate }: { item: NavigationItem; collapsed: boolean; onNavigate: () => void }) =>
  item.external ? (
    <ExternalNavItem item={item} collapsed={collapsed} />
  ) : (
  <NavLink
    to={item.href}
    onClick={onNavigate}
    data-nav-item
    title={collapsed ? item.name : undefined}
    className={({ isActive }) =>
      cn(ITEM_BASE, collapsed && 'lg:justify-center lg:px-0', isActive ? 'text-forest-900 dark:text-forest-50' : IDLE_ITEM)
    }
  >
    {({ isActive }) => (
      <>
        <item.icon
          className={cn(
            'mt-0.5 h-[18px] w-[18px] shrink-0 transition-colors duration-fast',
            isActive ? 'text-forest-700 dark:text-forest-300' : 'text-neutral-400 group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300'
          )}
          aria-hidden
        />
        <div className={cn('min-w-0 flex-1', collapsed && 'lg:sr-only')}>
          <p className="text-sm font-medium leading-tight">{item.name}</p>
          <p className={cn('mt-0.5 truncate text-xs', isActive ? 'text-forest-700/80 dark:text-forest-200/60' : 'text-neutral-400 dark:text-neutral-500')}>
            {item.description}
          </p>
        </div>
      </>
    )}
  </NavLink>
);

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleCollapsed = useUIStore((s) => s.toggleSidebarCollapsed);
  const user = useAuthStore((s) => s.user);
  const groups = visibleNav(user);
  const { pathname } = useLocation();
  const asideRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  // Items settle in once when the app shell first mounts (not on every route change)
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-nav-item], [data-nav-label]', {
        x: -10,
        autoAlpha: 0,
        duration: 0.5,
        ease: EASE.out,
        stagger: 0.035,
        delay: 0.05,
        clearProps: 'transform,opacity,visibility',
      });
    },
    { scope: asideRef }
  );

  // The active highlight slides between items; first placement is instant
  useLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const active = list.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!active) {
      gsap.to(indicator, { autoAlpha: 0, duration: 0.2, overwrite: true });
      return;
    }
    const to = { y: active.offsetTop, height: active.offsetHeight, autoAlpha: 1 };
    if (!placed.current || prefersReducedMotion()) {
      gsap.set(indicator, to);
      placed.current = true;
    } else {
      gsap.to(indicator, { ...to, duration: 0.45, ease: EASE.out, overwrite: true });
    }
  }, [pathname, collapsed]);

  // Escape closes the mobile drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-neutral-950/40 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={onClose}
        aria-hidden
      />

      <aside
        ref={asideRef}
        className={cn(
          'fixed left-0 top-0 z-40 h-screen transition-[transform,width] duration-300 ease-out',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'w-64 lg:w-[72px]' : 'w-64'
        )}
        aria-label="Main navigation"
      >
        <div className="flex h-full flex-col overflow-y-auto overflow-x-hidden border-r border-neutral-200/80 bg-white shadow-[1px_0_0_rgb(255_255_255/0.6)] dark:border-white/[0.06] dark:bg-[#111614] dark:shadow-none">
          <div className={cn('flex h-16 shrink-0 items-center justify-between px-4', collapsed && 'lg:justify-center lg:px-0')}>
            <NavLink to="/" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-forest-500" onClick={onClose}>
              <BrandMark className="h-8 w-8" />
              <span className={cn('leading-tight', collapsed && 'lg:hidden')}>
                <span className="block text-sm font-semibold tracking-[-0.01em] text-neutral-900 dark:text-white">Bihar Air Quality</span>
                <span className="block text-[11px] text-neutral-500">Research & Analytics</span>
              </span>
            </NavLink>
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-neutral-100 lg:hidden dark:hover:bg-white/[0.06]" aria-label="Close menu">
              <X className="h-5 w-5 text-neutral-500" />
            </button>
          </div>

          <div ref={listRef} className="relative flex-1 px-3 pb-4 pt-3">
            <span
              ref={indicatorRef}
              className="pointer-events-none absolute left-3 right-3 top-0 rounded-xl bg-forest-50 ring-1 ring-inset ring-forest-100 dark:bg-forest-900/35 dark:ring-forest-800/40"
              style={{ visibility: 'hidden' }}
              aria-hidden
            >
              <span className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-forest-600 dark:bg-forest-300" />
            </span>
            {groups.map((group, gi) => (
              <div key={group.label} className={gi ? 'mt-6' : undefined}>
                <p
                  data-nav-label
                  className={cn(
                    'mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-neutral-400 dark:text-neutral-500',
                    collapsed && 'lg:sr-only'
                  )}
                >
                  {group.label}
                </p>
                {collapsed && gi > 0 && <div className="mx-auto mb-3 hidden h-px w-8 bg-neutral-200 lg:block dark:bg-white/[0.08]" aria-hidden />}
                <nav aria-label={group.label} className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavItem key={item.href} item={item} collapsed={collapsed} onNavigate={onClose} />
                  ))}
                </nav>
              </div>
            ))}
          </div>

          <div className={cn('border-t border-neutral-200/80 p-4 text-[11px] leading-relaxed text-neutral-500 dark:border-white/[0.06]', collapsed && 'lg:hidden')}>
            <DataNote />
          </div>
          <div className={cn('hidden border-t border-neutral-200/80 p-2 lg:block dark:border-white/[0.06]')}>
            <button
              type="button"
              onClick={toggleCollapsed}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:hover:bg-white/[0.05] dark:hover:text-neutral-200',
                collapsed && 'justify-center px-0'
              )}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
              {!collapsed && <span>Collapse</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
