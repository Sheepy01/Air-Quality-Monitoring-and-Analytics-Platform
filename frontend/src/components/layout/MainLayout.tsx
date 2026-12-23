import React, { Suspense, useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';
import { useUIStore } from '@/store/uiStore';
import { useReveal } from '@/lib/motion';

/** Reveals the page's [data-reveal] blocks as they scroll into view (once per page mount) */
function RevealScope({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, { stagger: 0.05 });
  return <div ref={ref}>{children}</div>;
}

const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const { pathname } = useLocation();
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div
      className="relative isolate min-h-screen bg-background"
      style={{ '--sidebar-w': collapsed ? '72px' : '256px' } as CSSProperties}
    >
      {/* Faint canopy light at the top of the workspace */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(900px_360px_at_30%_-80px,rgb(43_138_100/0.07),transparent_70%)] dark:bg-[radial-gradient(900px_360px_at_30%_-80px,rgb(74_165_127/0.08),transparent_70%)]"
        aria-hidden
      />
      <Navbar toggleSidebar={() => setSidebarOpen((open) => !open)} />
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <main className="pt-16 transition-[padding] duration-300 ease-out lg:pl-[var(--sidebar-w)]">
        {/* pb-28 keeps the last controls clear of the floating chat launcher */}
        <div className="mx-auto max-w-[1440px] px-4 pb-28 pt-7 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="flex h-[50vh] items-center justify-center gap-2 text-sm text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
              </div>
            }
          >
            <RevealScope key={pathname}>
              <Outlet />
            </RevealScope>
          </Suspense>
        </div>
      </main>

      <div className="transition-[padding] duration-300 ease-out lg:pl-[var(--sidebar-w)]">
        <Footer />
      </div>
    </div>
  );
};

export default MainLayout;
